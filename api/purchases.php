<?php
// api/purchases.php - Purchase Transactions CRUD with Atomic Transactions
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

sendCorsHeaders();

$pdo = Database::getConnection();
$method = $_SERVER['REQUEST_METHOD'];

// Handle GET: List purchases or fetch single purchase with packets
if ($method === 'GET') {
    $purchaseId = isset($_GET['id']) ? (int)$_GET['id'] : null;
    $receiptNo = isset($_GET['receipt_no']) ? trim($_GET['receipt_no']) : null;

    if ($purchaseId || $receiptNo) {
        $where = $purchaseId ? "p.id = :id" : "p.receipt_no = :receipt_no";
        $param = $purchaseId ? ['id' => $purchaseId] : ['receipt_no' => $receiptNo];

        $stmt = $pdo->prepare("
            SELECT 
                p.*,
                s.mobile as seller_mobile_raw,
                s.village as seller_village_raw,
                s.balance_due as seller_total_balance_due,
                DATE_FORMAT(p.purchase_date, '%d-%m-%Y %h:%i %p') AS purchase_date_formatted
            FROM purchases p
            LEFT JOIN sellers s ON p.seller_id = s.id
            WHERE {$where}
        ");
        $stmt->execute($param);
        $purchase = $stmt->fetch();

        if (!$purchase) {
            jsonResponse(['success' => false, 'error' => 'Purchase record not found'], 404);
        }

        // Fetch packets
        $packetStmt = $pdo->prepare("
            SELECT * FROM purchase_packets 
            WHERE purchase_id = :id 
            ORDER BY serial_no ASC
        ");
        $packetStmt->execute(['id' => $purchase['id']]);
        $packets = $packetStmt->fetchAll();

        // Fetch payments made for this purchase
        $paymentStmt = $pdo->prepare("
            SELECT * FROM payments 
            WHERE purchase_id = :id 
            ORDER BY payment_date ASC
        ");
        $paymentStmt->execute(['id' => $purchase['id']]);
        $payments = $paymentStmt->fetchAll();

        // Fetch business settings for receipt
        $settingsStmt = $pdo->query("SELECT `key`, `value` FROM settings");
        $settings = $settingsStmt->fetchAll(PDO::FETCH_KEY_PAIR);

        jsonResponse([
            'success'   => true,
            'purchase'  => $purchase,
            'packets'   => $packets,
            'payments'  => $payments,
            'settings'  => $settings
        ]);
    }

    // List purchases with search & filters
    $search = trim($_GET['search'] ?? '');
    $dateFrom = trim($_GET['date_from'] ?? '');
    $dateTo = trim($_GET['date_to'] ?? '');
    $grainType = trim($_GET['grain_type'] ?? '');
    $paymentStatus = trim($_GET['payment_status'] ?? '');
    $sellerId = isset($_GET['seller_id']) ? (int)$_GET['seller_id'] : null;

    $conditions = ["1=1"];
    $params = [];

    if (!empty($search)) {
        $conditions[] = "(p.receipt_no LIKE :search OR p.seller_name LIKE :search OR p.seller_mobile LIKE :search OR p.seller_village LIKE :search)";
        $params['search'] = "%{$search}%";
    }

    if (!empty($dateFrom)) {
        $conditions[] = "DATE(p.purchase_date) >= :date_from";
        $params['date_from'] = $dateFrom;
    }

    if (!empty($dateTo)) {
        $conditions[] = "DATE(p.purchase_date) <= :date_to";
        $params['date_to'] = $dateTo;
    }

    if (!empty($grainType) && $grainType !== 'all') {
        $conditions[] = "p.grain_type = :grain_type";
        $params['grain_type'] = $grainType;
    }

    if (!empty($paymentStatus) && $paymentStatus !== 'all') {
        $conditions[] = "p.payment_status = :payment_status";
        $params['payment_status'] = $paymentStatus;
    }

    if ($sellerId) {
        $conditions[] = "p.seller_id = :seller_id";
        $params['seller_id'] = $sellerId;
    }

    $whereClause = implode(" AND ", $conditions);

    $sql = "
        SELECT 
            p.*,
            DATE_FORMAT(p.purchase_date, '%d-%m-%Y %h:%i %p') AS purchase_date_formatted
        FROM purchases p
        WHERE {$whereClause}
        ORDER BY p.purchase_date DESC, p.id DESC
        LIMIT 200
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $purchases = $stmt->fetchAll();

    // Summary of current filter
    $summarySql = "
        SELECT 
            COUNT(p.id) AS total_count,
            COALESCE(SUM(p.net_weight), 0) AS total_net_weight,
            COALESCE(SUM(p.total_amount), 0) AS total_purchase_amount,
            COALESCE(SUM(p.paid_amount), 0) AS total_paid_amount,
            COALESCE(SUM(p.balance_amount), 0) AS total_balance_amount
        FROM purchases p
        WHERE {$whereClause}
    ";
    $summaryStmt = $pdo->prepare($summarySql);
    $summaryStmt->execute($params);
    $summary = $summaryStmt->fetch();

    jsonResponse([
        'success'   => true,
        'count'     => count($purchases),
        'purchases' => $purchases,
        'summary'   => $summary
    ]);
}

// Handle POST: Create new purchase
if ($method === 'POST') {
    $data = getJsonInput();

    $sellerName = trim($data['seller_name'] ?? '');
    $sellerMobile = trim($data['seller_mobile'] ?? '');
    $sellerVillage = trim($data['seller_village'] ?? '');
    $grainType = trim($data['grain_type'] ?? 'Wheat (गेहूं)');
    $dealRate = (float)($data['deal_rate'] ?? 0);
    $packets = $data['packets'] ?? []; // Array of weights: [56.5, 58.5, ...]
    $deductionWeight = (float)($data['deduction_weight'] ?? 0);
    $paidAmount = (float)($data['paid_amount'] ?? 0);
    $paymentMode = trim($data['payment_mode'] ?? 'Cash');
    $notes = trim($data['notes'] ?? '');
    $purchaseDate = trim($data['purchase_date'] ?? date('Y-m-d H:i:s'));

    // Validation
    if (empty($sellerName)) {
        jsonResponse(['success' => false, 'error' => 'Seller name is required'], 422);
    }
    if ($dealRate <= 0) {
        jsonResponse(['success' => false, 'error' => 'Valid deal rate per KG is required'], 422);
    }
    if (empty($packets) || !is_array($packets)) {
        jsonResponse(['success' => false, 'error' => 'At least one packet weight is required'], 422);
    }

    // Filter valid positive weights
    $cleanPackets = [];
    foreach ($packets as $pkt) {
        $w = (float)$pkt;
        if ($w > 0) {
            $cleanPackets[] = round($w, 3);
        }
    }

    if (empty($cleanPackets)) {
        jsonResponse(['success' => false, 'error' => 'No valid packet weights found'], 422);
    }

    $grossWeight = round(array_sum($cleanPackets), 3);
    $netWeight = max(0.000, round($grossWeight - $deductionWeight, 3));
    $totalAmount = round($netWeight * $dealRate, 2);
    $paidAmount = min($totalAmount, max(0.00, round($paidAmount, 2)));
    $balanceAmount = max(0.00, round($totalAmount - $paidAmount, 2));

    if ($balanceAmount <= 0.001) {
        $paymentStatus = 'Paid';
        $balanceAmount = 0.00;
    } elseif ($paidAmount > 0) {
        $paymentStatus = 'Partially Paid';
    } else {
        $paymentStatus = 'Pending';
    }

    // Begin ACID Transaction
    $pdo->beginTransaction();
    try {
        // 1. Resolve or create seller
        $sellerId = null;
        if (!empty($sellerMobile)) {
            $sellerCheck = $pdo->prepare("SELECT id FROM sellers WHERE mobile = :mobile LIMIT 1 FOR UPDATE");
            $sellerCheck->execute(['mobile' => $sellerMobile]);
            $existingSeller = $sellerCheck->fetch();
            if ($existingSeller) {
                $sellerId = (int)$existingSeller['id'];
                // Update village or name if newly provided
                $updateSeller = $pdo->prepare("
                    UPDATE sellers 
                    SET 
                        name = COALESCE(NULLIF(:name, ''), name),
                        village = COALESCE(NULLIF(:village, ''), village)
                    WHERE id = :id
                ");
                $updateSeller->execute([
                    'name'    => $sellerName,
                    'village' => $sellerVillage,
                    'id'      => $sellerId
                ]);
            }
        }

        if (!$sellerId) {
            // Check by exact name if no mobile
            $nameCheck = $pdo->prepare("SELECT id FROM sellers WHERE name = :name AND (mobile IS NULL OR mobile = '') LIMIT 1");
            $nameCheck->execute(['name' => $sellerName]);
            $existingByName = $nameCheck->fetch();

            if ($existingByName && empty($sellerMobile)) {
                $sellerId = (int)$existingByName['id'];
            } else {
                // Insert new seller
                $newSellerStmt = $pdo->prepare("
                    INSERT INTO sellers (name, mobile, village, notes)
                    VALUES (:name, :mobile, :village, :notes)
                ");
                $newSellerStmt->execute([
                    'name'    => $sellerName,
                    'mobile'  => $sellerMobile,
                    'village' => $sellerVillage,
                    'notes'   => 'Auto-created during purchase'
                ]);
                $sellerId = (int)$pdo->lastInsertId();
            }
        }

        // 2. Fetch receipt prefix from settings
        $prefixStmt = $pdo->query("SELECT value FROM settings WHERE `key` = 'receipt_prefix' LIMIT 1");
        $prefix = $prefixStmt->fetchColumn() ?: 'STM-2026';

        // 3. Generate sequential receipt number
        $receiptNo = generateReceiptNo($pdo, $prefix);

        // Check if client provided custom idempotency receipt number
        if (!empty($data['idempotency_key'])) {
            $idempCheck = $pdo->prepare("SELECT id, receipt_no FROM purchases WHERE notes LIKE :idemp LIMIT 1");
            $idempCheck->execute(['idemp' => '%IDEMP:' . $data['idempotency_key'] . '%']);
            $existingIdemp = $idempCheck->fetch();
            if ($existingIdemp) {
                $pdo->rollBack();
                jsonResponse([
                    'success'     => true,
                    'purchase_id' => $existingIdemp['id'],
                    'receipt_no'  => $existingIdemp['receipt_no'],
                    'message'     => 'Transaction already recorded (Idempotent replay)'
                ]);
            }
            $notes .= " [IDEMP:{$data['idempotency_key']}]";
        }

        // 4. Insert Purchase Header
        $insertPurchase = $pdo->prepare("
            INSERT INTO purchases (
                receipt_no, seller_id, seller_name, seller_mobile, seller_village,
                grain_type, deal_rate, total_packets, gross_weight, deduction_weight, net_weight,
                total_amount, paid_amount, balance_amount, payment_mode, payment_status,
                notes, purchase_date
            ) VALUES (
                :receipt_no, :seller_id, :seller_name, :seller_mobile, :seller_village,
                :grain_type, :deal_rate, :total_packets, :gross_weight, :deduction_weight, :net_weight,
                :total_amount, :paid_amount, :balance_amount, :payment_mode, :payment_status,
                :notes, :purchase_date
            )
        ");
        $insertPurchase->execute([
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
            'notes'            => $notes,
            'purchase_date'    => $purchaseDate
        ]);
        $purchaseId = (int)$pdo->lastInsertId();

        // 5. Insert Individual Packets
        $insertPacket = $pdo->prepare("
            INSERT INTO purchase_packets (purchase_id, serial_no, packet_weight, rate_applied, packet_amount)
            VALUES (:purchase_id, :serial_no, :packet_weight, :rate_applied, :packet_amount)
        ");
        $serial = 1;
        foreach ($cleanPackets as $pWeight) {
            $packetAmount = round($pWeight * $dealRate, 2);
            $insertPacket->execute([
                'purchase_id'   => $purchaseId,
                'serial_no'     => $serial++,
                'packet_weight' => $pWeight,
                'rate_applied'  => $dealRate,
                'packet_amount' => $packetAmount
            ]);
        }

        // 6. Record Initial Payment if paidAmount > 0
        if ($paidAmount > 0) {
            $insertPayment = $pdo->prepare("
                INSERT INTO payments (purchase_id, seller_id, amount, payment_mode, notes, payment_date)
                VALUES (:purchase_id, :seller_id, :amount, :payment_mode, :notes, :payment_date)
            ");
            $insertPayment->execute([
                'purchase_id'  => $purchaseId,
                'seller_id'    => $sellerId,
                'amount'       => $paidAmount,
                'payment_mode' => $paymentMode,
                'notes'        => 'खरीद के समय प्रारंभिक भुगतान (Initial payment at purchase)',
                'payment_date' => $purchaseDate
            ]);
        }

        // 7. Update Seller Aggregate Stats
        updateSellerTotals($pdo, $sellerId);

        // 8. Log Audit
        logAudit($pdo, 'purchase', $purchaseId, 'create', "Created purchase {$receiptNo} for seller {$sellerName}", [
            'receipt_no'   => $receiptNo,
            'total_amount' => $totalAmount,
            'paid_amount'  => $paidAmount,
            'net_weight'   => $netWeight,
            'packets'      => count($cleanPackets)
        ]);

        $pdo->commit();

        jsonResponse([
            'success'     => true,
            'purchase_id' => $purchaseId,
            'receipt_no'  => $receiptNo,
            'seller_id'   => $sellerId,
            'summary'     => [
                'total_packets'  => count($cleanPackets),
                'gross_weight'   => $grossWeight,
                'deduction'      => $deductionWeight,
                'net_weight'     => $netWeight,
                'deal_rate'      => $dealRate,
                'total_amount'   => $totalAmount,
                'paid_amount'    => $paidAmount,
                'balance_amount' => $balanceAmount,
                'payment_status' => $paymentStatus
            ],
            'message'     => 'Purchase completed and receipt generated successfully'
        ], 201);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse([
            'success' => false,
            'error'   => 'Transaction failed: ' . $e->getMessage()
        ], 500);
    }
}

// Handle PUT: Update an existing purchase
if ($method === 'PUT') {
    $purchaseId = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if (!$purchaseId) {
        jsonResponse(['success' => false, 'error' => 'Purchase ID required'], 400);
    }

    $data = getJsonInput();
    $editReason = trim($data['edit_reason'] ?? 'Routine update');

    // Fetch existing purchase
    $stmt = $pdo->prepare("SELECT * FROM purchases WHERE id = :id");
    $stmt->execute(['id' => $purchaseId]);
    $old = $stmt->fetch();
    if (!$old) {
        jsonResponse(['success' => false, 'error' => 'Purchase not found'], 404);
    }

    $sellerName = trim($data['seller_name'] ?? $old['seller_name']);
    $sellerMobile = trim($data['seller_mobile'] ?? $old['seller_mobile']);
    $sellerVillage = trim($data['seller_village'] ?? $old['seller_village']);
    $grainType = trim($data['grain_type'] ?? $old['grain_type']);
    $dealRate = isset($data['deal_rate']) ? (float)$data['deal_rate'] : (float)$old['deal_rate'];
    $deductionWeight = isset($data['deduction_weight']) ? (float)$data['deduction_weight'] : (float)$old['deduction_weight'];
    $notes = trim($data['notes'] ?? $old['notes']);

    // Check if new packet array provided
    $hasNewPackets = isset($data['packets']) && is_array($data['packets']) && !empty($data['packets']);

    $pdo->beginTransaction();
    try {
        if ($hasNewPackets) {
            $cleanPackets = [];
            foreach ($data['packets'] as $p) {
                $w = (float)$p;
                if ($w > 0) $cleanPackets[] = round($w, 3);
            }
            $grossWeight = round(array_sum($cleanPackets), 3);
            $totalPackets = count($cleanPackets);

            // Delete old packets and re-insert
            $delStmt = $pdo->prepare("DELETE FROM purchase_packets WHERE purchase_id = :id");
            $delStmt->execute(['id' => $purchaseId]);

            $insStmt = $pdo->prepare("
                INSERT INTO purchase_packets (purchase_id, serial_no, packet_weight, rate_applied, packet_amount)
                VALUES (:purchase_id, :serial_no, :packet_weight, :rate_applied, :packet_amount)
            ");
            $sno = 1;
            foreach ($cleanPackets as $pw) {
                $insStmt->execute([
                    'purchase_id'   => $purchaseId,
                    'serial_no'     => $sno++,
                    'packet_weight' => $pw,
                    'rate_applied'  => $dealRate,
                    'packet_amount' => round($pw * $dealRate, 2)
                ]);
            }
        } else {
            $grossWeight = (float)$old['gross_weight'];
            $totalPackets = (int)$old['total_packets'];
            // If rate changed, update packets
            if ($dealRate != (float)$old['deal_rate']) {
                $updatePackets = $pdo->prepare("
                    UPDATE purchase_packets 
                    SET rate_applied = :rate, packet_amount = ROUND(packet_weight * :rate, 2)
                    WHERE purchase_id = :id
                ");
                $updatePackets->execute(['rate' => $dealRate, 'id' => $purchaseId]);
            }
        }

        $netWeight = max(0.000, round($grossWeight - $deductionWeight, 3));
        $totalAmount = round($netWeight * $dealRate, 2);
        $paidAmount = (float)$old['paid_amount'];
        $balanceAmount = max(0.00, round($totalAmount - $paidAmount, 2));

        if ($balanceAmount <= 0.001) {
            $paymentStatus = 'Paid';
            $balanceAmount = 0.00;
        } elseif ($paidAmount > 0) {
            $paymentStatus = 'Partially Paid';
        } else {
            $paymentStatus = 'Pending';
        }

        $updatePurchase = $pdo->prepare("
            UPDATE purchases 
            SET 
                seller_name = :seller_name,
                seller_mobile = :seller_mobile,
                seller_village = :seller_village,
                grain_type = :grain_type,
                deal_rate = :deal_rate,
                total_packets = :total_packets,
                gross_weight = :gross_weight,
                deduction_weight = :deduction_weight,
                net_weight = :net_weight,
                total_amount = :total_amount,
                balance_amount = :balance_amount,
                payment_status = :payment_status,
                notes = :notes
            WHERE id = :id
        ");
        $updatePurchase->execute([
            'seller_name'      => $sellerName,
            'seller_mobile'    => $sellerMobile,
            'seller_village'   => $sellerVillage,
            'grain_type'       => $grainType,
            'deal_rate'        => $dealRate,
            'total_packets'    => $totalPackets,
            'gross_weight'     => $grossWeight,
            'deduction_weight' => $deductionWeight,
            'net_weight'       => $netWeight,
            'total_amount'     => $totalAmount,
            'balance_amount'   => $balanceAmount,
            'payment_status'   => $paymentStatus,
            'notes'            => $notes,
            'id'               => $purchaseId
        ]);

        // Update seller totals
        updateSellerTotals($pdo, (int)$old['seller_id']);

        // Log audit
        logAudit($pdo, 'purchase', $purchaseId, 'update', "Edited purchase {$old['receipt_no']}: {$editReason}", [
            'old' => $old,
            'new' => ['deal_rate' => $dealRate, 'total_amount' => $totalAmount, 'balance' => $balanceAmount]
        ]);

        $pdo->commit();
        jsonResponse(['success' => true, 'message' => 'Purchase record updated successfully']);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Update failed: ' . $e->getMessage()], 500);
    }
}

// Handle DELETE: Delete purchase record with confirmation & safeguards
if ($method === 'DELETE') {
    $purchaseId = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if (!$purchaseId) {
        jsonResponse(['success' => false, 'error' => 'Purchase ID required'], 400);
    }

    $stmt = $pdo->prepare("SELECT * FROM purchases WHERE id = :id");
    $stmt->execute(['id' => $purchaseId]);
    $purchase = $stmt->fetch();
    if (!$purchase) {
        jsonResponse(['success' => false, 'error' => 'Purchase record not found'], 404);
    }

    $sellerId = (int)$purchase['seller_id'];

    $pdo->beginTransaction();
    try {
        // Cascade delete removes purchase_packets and payments
        $del = $pdo->prepare("DELETE FROM purchases WHERE id = :id");
        $del->execute(['id' => $purchaseId]);

        // Recompute seller totals
        updateSellerTotals($pdo, $sellerId);

        // Audit log
        logAudit($pdo, 'purchase', $purchaseId, 'delete', "Deleted purchase {$purchase['receipt_no']}", $purchase);

        $pdo->commit();
        jsonResponse(['success' => true, 'message' => 'Purchase record deleted and seller balance recalculated']);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Deletion failed: ' . $e->getMessage()], 500);
    }
}
