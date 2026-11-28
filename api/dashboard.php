<?php
// api/dashboard.php - Real-time Business Dashboard Data
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

sendCorsHeaders();

$pdo = Database::getConnection();

$filter = $_GET['filter'] ?? 'today';
$customDate = $_GET['date'] ?? null;
$startDate = $_GET['start_date'] ?? null;
$endDate = $_GET['end_date'] ?? null;

// Determine date conditions
$todayStr = date('Y-m-d');
$yesterdayStr = date('Y-m-d', strtotime('-1 day'));

switch ($filter) {
    case 'yesterday':
        $dateCondition = "DATE(p.purchase_date) = '{$yesterdayStr}'";
        $periodLabel = "Yesterday (" . date('d M Y', strtotime($yesterdayStr)) . ")";
        break;
    case 'this_week':
        $startOfWeek = date('Y-m-d', strtotime('monday this week'));
        $dateCondition = "DATE(p.purchase_date) >= '{$startOfWeek}' AND DATE(p.purchase_date) <= '{$todayStr}'";
        $periodLabel = "This Week (" . date('d M', strtotime($startOfWeek)) . " - Today)";
        break;
    case 'custom':
        if ($startDate && $endDate) {
            $dateCondition = "DATE(p.purchase_date) BETWEEN '{$startDate}' AND '{$endDate}'";
            $periodLabel = "Range: {$startDate} to {$endDate}";
        } elseif ($customDate) {
            $dateCondition = "DATE(p.purchase_date) = '{$customDate}'";
            $periodLabel = date('d M Y', strtotime($customDate));
        } else {
            $dateCondition = "DATE(p.purchase_date) = '{$todayStr}'";
            $periodLabel = "Today (" . date('d M Y') . ")";
        }
        break;
    case 'all':
        $dateCondition = "1=1";
        $periodLabel = "All Time";
        break;
    case 'today':
    default:
        $dateCondition = "DATE(p.purchase_date) = '{$todayStr}'";
        $periodLabel = "Today (" . date('d M Y') . ")";
        break;
}

// 1. Fetch Key Statistics
$statsQuery = "
    SELECT 
        COALESCE(SUM(p.total_amount), 0) AS total_purchases_amount,
        COALESCE(SUM(p.net_weight), 0) AS total_net_weight_kg,
        COALESCE(SUM(p.gross_weight), 0) AS total_gross_weight_kg,
        COALESCE(COUNT(DISTINCT p.seller_id), 0) AS sellers_visited_count,
        COALESCE(SUM(p.paid_amount), 0) AS total_amount_paid,
        COALESCE(SUM(p.balance_amount), 0) AS total_pending_balance,
        COUNT(p.id) AS total_transactions_count,
        COALESCE(SUM(p.total_packets), 0) AS total_packets_count
    FROM purchases p
    WHERE {$dateCondition}
";
$statsStmt = $pdo->query($statsQuery);
$stats = $statsStmt->fetch();

// Format numbers
$totalNetWeightKg = (float)$stats['total_net_weight_kg'];
$totalQuintals = round($totalNetWeightKg / 100, 2);

$statsFormatted = [
    'total_purchases_amount' => (float)$stats['total_purchases_amount'],
    'total_net_weight_kg'    => $totalNetWeightKg,
    'total_quintals'         => $totalQuintals,
    'total_gross_weight_kg'  => (float)$stats['total_gross_weight_kg'],
    'sellers_visited_count'  => (int)$stats['sellers_visited_count'],
    'total_amount_paid'      => (float)$stats['total_amount_paid'],
    'total_pending_balance'  => (float)$stats['total_pending_balance'],
    'total_transactions_count' => (int)$stats['total_transactions_count'],
    'total_packets_count'    => (int)$stats['total_packets_count'],
    'period_label'           => $periodLabel,
    'filter'                 => $filter
];

// 2. Fetch Purchases List for this period
$purchasesQuery = "
    SELECT 
        p.id,
        p.receipt_no,
        p.seller_id,
        p.seller_name,
        p.seller_mobile,
        p.seller_village,
        p.grain_type,
        p.deal_rate,
        p.total_packets,
        p.gross_weight,
        p.deduction_weight,
        p.net_weight,
        p.total_amount,
        p.paid_amount,
        p.balance_amount,
        p.payment_mode,
        p.payment_status,
        p.notes,
        p.purchase_date,
        TIME_FORMAT(p.purchase_date, '%h:%i %p') AS purchase_time_formatted,
        DATE_FORMAT(p.purchase_date, '%d-%m-%Y') AS purchase_date_formatted
    FROM purchases p
    WHERE {$dateCondition}
    ORDER BY p.purchase_date DESC, p.id DESC
";
$purchasesStmt = $pdo->query($purchasesQuery);
$purchases = $purchasesStmt->fetchAll();

// 3. Last 7 Days Daily Trends for Chart
$trendQuery = "
    SELECT 
        DATE(p.purchase_date) as date,
        DATE_FORMAT(p.purchase_date, '%d %b') as date_label,
        COALESCE(SUM(p.total_amount), 0) as daily_amount,
        COALESCE(SUM(p.net_weight), 0) as daily_weight,
        COUNT(p.id) as transactions_count
    FROM purchases p
    WHERE p.purchase_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
    GROUP BY DATE(p.purchase_date)
    ORDER BY DATE(p.purchase_date) ASC
";
$trendStmt = $pdo->query($trendQuery);
$trends = $trendStmt->fetchAll();

// 4. Grain Distribution in this period
$grainQuery = "
    SELECT 
        p.grain_type,
        COUNT(p.id) AS transactions,
        COALESCE(SUM(p.net_weight), 0) AS total_weight_kg,
        COALESCE(SUM(p.total_amount), 0) AS total_amount
    FROM purchases p
    WHERE {$dateCondition}
    GROUP BY p.grain_type
    ORDER BY total_amount DESC
";
$grainStmt = $pdo->query($grainQuery);
$grainBreakdown = $grainStmt->fetchAll();

// 5. Overall Business Totals (All time)
$overallStmt = $pdo->query("
    SELECT 
        COALESCE(SUM(total_amount), 0) AS all_time_amount,
        COALESCE(SUM(net_weight), 0) AS all_time_weight_kg,
        COALESCE(SUM(balance_amount), 0) AS all_time_pending_balance,
        (SELECT COUNT(id) FROM sellers) AS total_registered_sellers,
        COUNT(id) AS total_all_purchases
    FROM purchases
");
$overall = $overallStmt->fetch();

jsonResponse([
    'success'         => true,
    'filter'          => $filter,
    'period_label'    => $periodLabel,
    'current_date'    => date('d M Y, l'),
    'stats'           => $statsFormatted,
    'purchases'       => $purchases,
    'trends'          => $trends,
    'grain_breakdown' => $grainBreakdown,
    'overall'         => $overall
]);
