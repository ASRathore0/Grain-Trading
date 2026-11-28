<?php
// api/reports.php - Business Analytics & Excel/CSV Export
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

sendCorsHeaders();

$pdo = Database::getConnection();

$range = $_GET['range'] ?? 'this_month';
$startDate = $_GET['start_date'] ?? null;
$endDate = $_GET['end_date'] ?? null;
$export = $_GET['export'] ?? null;

$today = date('Y-m-d');

switch ($range) {
    case 'today':
        $dateCondition = "DATE(p.purchase_date) = '{$today}'";
        $rangeTitle = "Today (" . date('d M Y') . ")";
        break;
    case 'yesterday':
        $yesterday = date('Y-m-d', strtotime('-1 day'));
        $dateCondition = "DATE(p.purchase_date) = '{$yesterday}'";
        $rangeTitle = "Yesterday (" . date('d M Y', strtotime($yesterday)) . ")";
        break;
    case 'this_week':
        $startOfWeek = date('Y-m-d', strtotime('monday this week'));
        $dateCondition = "DATE(p.purchase_date) >= '{$startOfWeek}' AND DATE(p.purchase_date) <= '{$today}'";
        $rangeTitle = "This Week (" . date('d M', strtotime($startOfWeek)) . " to " . date('d M Y') . ")";
        break;
    case 'this_month':
        $startOfMonth = date('Y-m-01');
        $dateCondition = "DATE(p.purchase_date) >= '{$startOfMonth}' AND DATE(p.purchase_date) <= '{$today}'";
        $rangeTitle = date('F Y');
        break;
    case 'last_month':
        $startOfLastMonth = date('Y-m-01', strtotime('first day of last month'));
        $endOfLastMonth = date('Y-m-t', strtotime('last day of last month'));
        $dateCondition = "DATE(p.purchase_date) BETWEEN '{$startOfLastMonth}' AND '{$endOfLastMonth}'";
        $rangeTitle = date('F Y', strtotime('first day of last month'));
        break;
    case 'custom':
        if ($startDate && $endDate) {
            $dateCondition = "DATE(p.purchase_date) BETWEEN '{$startDate}' AND '{$endDate}'";
            $rangeTitle = "{$startDate} to {$endDate}";
        } else {
            $dateCondition = "1=1";
            $rangeTitle = "All Time";
        }
        break;
    case 'all':
    default:
        $dateCondition = "1=1";
        $rangeTitle = "All Time Record";
        break;
}

// If CSV export is requested
if ($export === 'csv') {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename=grain_purchase_report_' . date('Y-m-d') . '.csv');
    
    $output = fopen('php://output', 'w');
    // Output BOM for Excel UTF-8 Hindi compatibility
    fputs($output, "\xEF\xBB\xBF");
    
    // Header row
    fputcsv($output, [
        'Receipt No (रसीद सं.)',
        'Date & Time (दिनांक)',
        'Seller Name (विक्रेता नाम)',
        'Mobile (मोबाइल)',
        'Village (गांव)',
        'Grain Type (अनाज)',
        'Deal Rate/Kg (दर ₹/किग्रा)',
        'Packets (बोरी संख्या)',
        'Gross Weight (सकल वजन किग्रा)',
        'Deduction (कटौती किग्रा)',
        'Net Weight (शुद्ध वजन किग्रा)',
        'Quintals (कुंतल)',
        'Total Amount (कुल राशि ₹)',
        'Paid Amount (भुगतान ₹)',
        'Balance Due (शेष राशि ₹)',
        'Payment Mode (माध्यम)',
        'Payment Status (स्थिति)',
        'Notes (विवरण)'
    ]);

    $exportQuery = "
        SELECT 
            receipt_no, purchase_date, seller_name, seller_mobile, seller_village,
            grain_type, deal_rate, total_packets, gross_weight, deduction_weight, net_weight,
            ROUND(net_weight / 100, 2) AS quintals,
            total_amount, paid_amount, balance_amount, payment_mode, payment_status, notes
        FROM purchases p
        WHERE {$dateCondition}
        ORDER BY p.purchase_date ASC
    ";
    $stmt = $pdo->query($exportQuery);
    while ($row = $stmt->fetch(PDO::FETCH_NUM)) {
        fputcsv($output, $row);
    }
    fclose($output);
    exit;
}

// 1. Overall Summary Totals
$summaryStmt = $pdo->query("
    SELECT 
        COUNT(p.id) AS total_transactions,
        COALESCE(SUM(p.total_amount), 0) AS total_purchase_amount,
        COALESCE(SUM(p.net_weight), 0) AS total_net_weight_kg,
        COALESCE(SUM(p.gross_weight), 0) AS total_gross_weight_kg,
        COALESCE(SUM(p.deduction_weight), 0) AS total_deductions_kg,
        COALESCE(SUM(p.total_packets), 0) AS total_packets,
        COALESCE(SUM(p.paid_amount), 0) AS total_paid_amount,
        COALESCE(SUM(p.balance_amount), 0) AS total_balance_due,
        COUNT(DISTINCT p.seller_id) AS unique_sellers_count
    FROM purchases p
    WHERE {$dateCondition}
");
$summary = $summaryStmt->fetch();

$netWeightKg = (float)$summary['total_net_weight_kg'];
$summary['total_quintals'] = round($netWeightKg / 100, 2);

// 2. Grain-wise breakdown
$grainBreakdownStmt = $pdo->query("
    SELECT 
        p.grain_type,
        COUNT(p.id) AS transaction_count,
        COALESCE(SUM(p.total_packets), 0) AS packet_count,
        COALESCE(SUM(p.net_weight), 0) AS total_weight_kg,
        ROUND(COALESCE(SUM(p.net_weight), 0) / 100, 2) AS total_quintals,
        COALESCE(SUM(p.total_amount), 0) AS total_amount,
        ROUND(AVG(p.deal_rate), 2) AS avg_deal_rate
    FROM purchases p
    WHERE {$dateCondition}
    GROUP BY p.grain_type
    ORDER BY total_amount DESC
");
$grainBreakdown = $grainBreakdownStmt->fetchAll();

// 3. Payment Mode breakdown
$paymentModeStmt = $pdo->query("
    SELECT 
        p.payment_mode,
        COUNT(p.id) AS count,
        COALESCE(SUM(p.paid_amount), 0) AS total_paid
    FROM purchases p
    WHERE {$dateCondition}
    GROUP BY p.payment_mode
");
$paymentModes = $paymentModeStmt->fetchAll();

// 4. Daily time series for trend chart in selected range
$trendsStmt = $pdo->query("
    SELECT 
        DATE(p.purchase_date) AS date,
        DATE_FORMAT(p.purchase_date, '%d %b') AS date_formatted,
        COUNT(p.id) AS purchases_count,
        COALESCE(SUM(p.net_weight), 0) AS net_weight_kg,
        COALESCE(SUM(p.total_amount), 0) AS total_amount,
        COALESCE(SUM(p.paid_amount), 0) AS paid_amount
    FROM purchases p
    WHERE {$dateCondition}
    GROUP BY DATE(p.purchase_date)
    ORDER BY DATE(p.purchase_date) ASC
");
$trends = $trendsStmt->fetchAll();

// 5. Top 5 Sellers by procurement volume
$topSellersStmt = $pdo->query("
    SELECT 
        p.seller_name,
        p.seller_village,
        p.seller_mobile,
        COUNT(p.id) as purchases_count,
        COALESCE(SUM(p.net_weight), 0) AS total_weight_kg,
        COALESCE(SUM(p.total_amount), 0) AS total_amount,
        COALESCE(SUM(p.balance_amount), 0) AS pending_balance
    FROM purchases p
    WHERE {$dateCondition}
    GROUP BY p.seller_id, p.seller_name, p.seller_village, p.seller_mobile
    ORDER BY total_amount DESC
    LIMIT 10
");
$topSellers = $topSellersStmt->fetchAll();

jsonResponse([
    'success'         => true,
    'range'           => $range,
    'range_title'     => $rangeTitle,
    'summary'         => $summary,
    'grain_breakdown' => $grainBreakdown,
    'payment_modes'   => $paymentModes,
    'trends'          => $trends,
    'top_sellers'     => $topSellers
]);
