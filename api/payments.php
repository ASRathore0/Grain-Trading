<?php
// api/payments.php - Payment Management & Installments
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

sendCorsHeaders();

$pdo = Database::getConnection();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $purchaseId = isset($_GET['purchase_id']) ? (int)$_GET['purchase_id'] : null;
    $sellerId = isset($_GET['seller_id']) ? (int)$_GET['seller_id'] : null;

    if ($purchaseId) {
        $stmt = $pdo->prepare("
            SELECT pay.*, DATE_FORMAT(pay.payment_date, '%d-%m-%Y %h:%i %p') AS formatted_date
            FROM payments pay
            WHERE pay.purchase_id = :pid
            ORDER BY pay.payment_date ASC
        ");
        $stmt->execute(['pid' => $purchaseId]);
        jsonResponse(['success' => true, 'payments' => $stmt->fetchAll()]);
    }

    if ($sellerId) {
        $stmt = $pdo->prepare("
            SELECT pay.*, p.receipt_no, p.grain_type, DATE_FORMAT(pay.payment_date, '%d-%m-%Y %h:%i %p') AS formatted_date
            FROM payments pay
            JOIN purchases p ON pay.purchase_id = p.id
            WHERE pay.seller_id = :sid
            ORDER BY pay.payment_date DESC
        ");
        $stmt->execute(['sid' => $sellerId]);
        jsonResponse(['success' => true, 'payments' => $stmt->fetchAll()]);
    }

    // Recent payments list
    $stmt = $pdo->query("
        SELECT 
            pay.*,
            p.receipt_no,
            p.grain_type,
            s.name as seller_name,
            s.village as seller_village,
            DATE_FORMAT(pay.payment_date, '%d-%m-%Y %h:%i %p') AS formatted_date
        FROM payments pay
        JOIN purchases p ON pay.purchase_id = p.id
        JOIN sellers s ON pay.seller_id = s.id
        ORDER BY pay.payment_date DESC
        LIMIT 50
    ");
    jsonResponse(['success' => true, 'payments' => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    $data = getJsonInput();

    $purchaseId = isset($data['purchase_id']) ? (int)$data['purchase_id'] : 0;
    $amount = (float)($data['amount'] ?? 0);
    $paymentMode = trim($data['payment_mode'] ?? 'Cash');
    $notes = trim($data['notes'] ?? 'अतिरिक्त भुगतान (Additional Payment)');
    $paymentDate = trim($data['payment_date'] ?? date('Y-m-d H:i:s'));

    if (!$purchaseId) {
        jsonResponse(['success' => false, 'error' => 'Purchase ID is required'], 422);
    }
    if ($amount <= 0) {
        jsonResponse(['success' => false, 'error' => 'Payment amount must be greater than zero'], 422);
    }

    $pdo->beginTransaction();
    try {
        // Lock purchase record
        $stmt = $pdo->prepare("SELECT * FROM purchases WHERE id = :id FOR UPDATE");
        $stmt->execute(['id' => $purchaseId]);
        $purchase = $stmt->fetch();

        if (!$purchase) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'error' => 'Purchase not found'], 404);
        }

        $currentBalance = (float)$purchase['balance_amount'];
        if ($currentBalance <= 0) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'error' => 'This purchase has already been fully paid'], 400);
        }

        // Cap payment at current balance
        $appliedAmount = min($amount, $currentBalance);
        $newPaidAmount = round((float)$purchase['paid_amount'] + $appliedAmount, 2);
        $newBalanceAmount = max(0.00, round((float)$purchase['total_amount'] - $newPaidAmount, 2));
        $newStatus = ($newBalanceAmount <= 0.001) ? 'Paid' : 'Partially Paid';

        // 1. Insert into payments history
        $insPayment = $pdo->prepare("
            INSERT INTO payments (purchase_id, seller_id, amount, payment_mode, notes, payment_date)
            VALUES (:purchase_id, :seller_id, :amount, :payment_mode, :notes, :payment_date)
        ");
        $insPayment->execute([
            'purchase_id'  => $purchaseId,
            'seller_id'    => (int)$purchase['seller_id'],
            'amount'       => $appliedAmount,
            'payment_mode' => $paymentMode,
            'notes'        => $notes,
            'payment_date' => $paymentDate
        ]);
        $paymentRecordId = (int)$pdo->lastInsertId();

        // 2. Update purchase header
        $updatePurchase = $pdo->prepare("
            UPDATE purchases 
            SET 
                paid_amount = :paid,
                balance_amount = :balance,
                payment_status = :status,
                payment_mode = :mode
            WHERE id = :id
        ");
        $updatePurchase->execute([
            'paid'    => $newPaidAmount,
            'balance' => $newBalanceAmount,
            'status'  => $newStatus,
            'mode'    => $paymentMode,
            'id'      => $purchaseId
        ]);

        // 3. Update seller running totals
        updateSellerTotals($pdo, (int)$purchase['seller_id']);

        // 4. Audit Log
        logAudit($pdo, 'payment', $paymentRecordId, 'create', "Added payment of ₹{$appliedAmount} for receipt {$purchase['receipt_no']}", [
            'purchase_id'    => $purchaseId,
            'receipt_no'     => $purchase['receipt_no'],
            'applied_amount' => $appliedAmount,
            'new_balance'    => $newBalanceAmount,
            'new_status'     => $newStatus,
            'payment_mode'   => $paymentMode
        ]);

        $pdo->commit();

        jsonResponse([
            'success'            => true,
            'payment_id'         => $paymentRecordId,
            'applied_amount'     => $appliedAmount,
            'new_paid_amount'    => $newPaidAmount,
            'new_balance_amount' => $newBalanceAmount,
            'new_payment_status' => $newStatus,
            'message'            => "Payment of ₹" . number_format($appliedAmount, 2) . " recorded successfully"
        ]);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Payment failed: ' . $e->getMessage()], 500);
    }
}
