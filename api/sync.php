<?php
// api/sync.php - Offline Purchases Batch Synchronization
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

sendCorsHeaders();

$pdo = Database::getConnection();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'error' => 'Method not allowed'], 405);
}

$data = getJsonInput();
$queue = $data['queue'] ?? [];

if (!is_array($queue) || empty($queue)) {
    jsonResponse(['success' => false, 'error' => 'Empty sync queue provided'], 422);
}

// Fetch receipt prefix from settings
$prefixStmt = $pdo->query("SELECT value FROM settings WHERE `key` = 'receipt_prefix' LIMIT 1");
$prefix = $prefixStmt->fetchColumn() ?: 'STM-2026';

$results = [];

foreach ($queue as $item) {
    $offlineId = trim($item['offline_id'] ?? '');
    $sellerName = trim($item['seller_name'] ?? '');
    $sellerMobile = trim($item['seller_mobile'] ?? '');
    $sellerVillage = trim($item['seller_village'] ?? '');
    $grainType = trim($item['grain_type'] ?? 'Wheat (गेहूं)');
    $dealRate = (float)($item['deal_rate'] ?? 0);
    $packets = $item['packets'] ?? [];
    $deductionWeight = (float)($item['deduction_weight'] ?? 0);
    $paidAmount = (float)($item['paid_amount'] ?? 0);
    $paymentMode = trim($item['payment_mode'] ?? 'Cash');
    $notes = trim($item['notes'] ?? '');
    $purchaseDate = trim($item['purchase_date'] ?? date('Y-m-d H:i:s'));

    if (empty($sellerName) || $dealRate <= 0 || empty($packets)) {
        $results[] = [
            'offline_id' => $offlineId,
            'status'     => 'error',
            'error'      => 'Missing mandatory fields'
        ];
        continue;
    }

    // Check duplicate offline idempotency key
    if (!empty($offlineId)) {
        $checkStmt = $pdo->prepare("SELECT id, receipt_no FROM purchases WHERE notes LIKE :token LIMIT 1");
        $checkStmt->execute(['token' => "%[OFFLINE_SYNC:{$offlineId}]%"]);
        $existing = $checkStmt->fetch();
        if ($existing) {
            $results[] = [
                'offline_id'  => $offlineId,
                'status'      => 'already_synced',
                'purchase_id' => $existing['id'],
                'receipt_no'  => $existing['receipt_no']
            ];
            continue;
        }
    }

    $cleanPackets = [];
    foreach ($packets as $pkt) {
        $w = (float)$pkt;
        if ($w > 0) $cleanPackets[] = round($w, 3);
    }
    if (empty($cleanPackets)) {
        $results[] = [
            'offline_id' => $offlineId,
            'status'     => 'error',
            'error'      => 'No valid packets'
        ];
        continue;
    }

    $grossWeight = round(array_sum($cleanPackets), 3);
    $netWeight = max(0.000, round($grossWeight - $deductionWeight, 3));
    $totalAmount = round($netWeight * $dealRate, 2);
    $paidAmount = min($totalAmount, max(0.00, round($paidAmount, 2)));
    $balanceAmount = max(0.00, round($totalAmount - $paidAmount, 2));

    $paymentStatus = ($balanceAmount <= 0.001) ? 'Paid' : (($paidAmount > 0) ? 'Partially Paid' : 'Pending');

    $syncNotes = $notes . ($offlineId ? " [OFFLINE_SYNC:{$offlineId}]" : "");

    $pdo->beginTransaction();
    try {
        // Find or create seller
        $sellerId = null;
        if (!empty($sellerMobile)) {
            $sellerCheck = $pdo->prepare("SELECT id FROM sellers WHERE mobile = :mobile LIMIT 1 FOR UPDATE");
            $sellerCheck->execute(['mobile' => $sellerMobile]);
            $existingSeller = $sellerCheck->fetch();
            if ($existingSeller) {
                $sellerId = (int)$existingSeller['id'];
            }
        }

        if (!$sellerId) {
            $insSeller = $pdo->prepare("
                INSERT INTO sellers (name, mobile, village, notes)
                VALUES (:name, :mobile, :village, :notes)
            ");
            $insSeller->execute([
                'name'    => $sellerName,
                'mobile'  => $sellerMobile,
                'village' => $sellerVillage,
                'notes'   => 'Auto-created during offline sync'
            ]);
            $sellerId = (int)$pdo->lastInsertId();
        }

        // Generate receipt number
        $receiptNo = generateReceiptNo($pdo, $prefix);

        // Insert purchase
        $insPurchase = $pdo->prepare("
            INSERT INTO purchases (
                receipt_no, seller_id, seller_name, seller_mobile, seller_village,
                grain_type, deal_rate, total_packets, gross_weight, deduction_weight, net_weight,
                total_amount, paid_amount, balance_amount, payment_mode, payment_status,
                notes, purchase_date, is_synced
            ) VALUES (
                :receipt_no, :seller_id, :seller_name, :seller_mobile, :seller_village,
                :grain_type, :deal_rate, :total_packets, :gross_weight, :deduction_weight, :net_weight,
                :total_amount, :paid_amount, :balance_amount, :payment_mode, :payment_status,
                :notes, :purchase_date, 1
            )
        ");
        $insPurchase->execute([
            'receipt_no'       => $receiptNo,
            'seller_id'        => $sellerId,
            'seller_name'      => $sellerName,
            'seller_mobile'    => $sellerMobile,
            'seller_village'   => $sellerVillage,
            'grain_type'       => $grainType,
            'deal_rate'        => $dealRate,
            'total_packets'    => count($cleanPackets),
            'gross_weight'     => $grossWeight,
            'deduction_weight' => $deductionWeight,
            'net_weight'       => $netWeight,
            'total_amount'     => $totalAmount,
            'paid_amount'      => $paidAmount,
            'balance_amount'   => $balanceAmount,
            'payment_mode'     => $paymentMode,
            'payment_status'   => $paymentStatus,
            'notes'            => $syncNotes,
            'purchase_date'    => $purchaseDate
        ]);
        $purchaseId = (int)$pdo->lastInsertId();

        // Insert packets
        $insPacket = $pdo->prepare("
            INSERT INTO purchase_packets (purchase_id, serial_no, packet_weight, rate_applied, packet_amount)
            VALUES (:purchase_id, :serial_no, :packet_weight, :rate_applied, :packet_amount)
        ");
        $sno = 1;
        foreach ($cleanPackets as $pw) {
            $insPacket->execute([
                'purchase_id'   => $purchaseId,
                'serial_no'     => $sno++,
                'packet_weight' => $pw,
                'rate_applied'  => $dealRate,
                'packet_amount' => round($pw * $dealRate, 2)
            ]);
        }

        // Insert payment if any
        if ($paidAmount > 0) {
            $insPayment = $pdo->prepare("
                INSERT INTO payments (purchase_id, seller_id, amount, payment_mode, notes, payment_date)
                VALUES (:purchase_id, :seller_id, :amount, :payment_mode, :notes, :payment_date)
            ");
            $insPayment->execute([
                'purchase_id'  => $purchaseId,
                'seller_id'    => $sellerId,
                'amount'       => $paidAmount,
                'payment_mode' => $paymentMode,
                'notes'        => 'ऑफ़लाइन सिंक प्रारंभिक भुगतान',
                'payment_date' => $purchaseDate
            ]);
        }

        updateSellerTotals($pdo, $sellerId);
        logAudit($pdo, 'purchase', $purchaseId, 'sync', "Synced offline purchase {$receiptNo} ({$offlineId})");

        $pdo->commit();

        $results[] = [
            'offline_id'  => $offlineId,
            'status'      => 'synced',
            'purchase_id' => $purchaseId,
            'receipt_no'  => $receiptNo
        ];

    } catch (Exception $e) {
        $pdo->rollBack();
        $results[] = [
            'offline_id' => $offlineId,
            'status'     => 'error',
            'error'      => $e->getMessage()
        ];
    }
}

jsonResponse([
    'success' => true,
    'synced'  => count(array_filter($results, fn($r) => $r['status'] === 'synced')),
    'results' => $results
]);
