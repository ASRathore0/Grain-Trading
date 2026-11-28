<?php
// api/sellers.php - Seller Management & Search
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

sendCorsHeaders();

$pdo = Database::getConnection();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $sellerId = isset($_GET['id']) ? (int)$_GET['id'] : null;
    $query = isset($_GET['q']) ? trim($_GET['q']) : '';

    if ($sellerId) {
        $stmt = $pdo->prepare("SELECT * FROM sellers WHERE id = :id");
        $stmt->execute(['id' => $sellerId]);
        $seller = $stmt->fetch();

        if (!$seller) {
            jsonResponse(['success' => false, 'error' => 'Seller not found'], 404);
        }

        $purchasesStmt = $pdo->prepare("
            SELECT 
                p.*,
                DATE_FORMAT(p.purchase_date, '%d-%m-%Y %h:%i %p') AS formatted_date
            FROM purchases p
            WHERE p.seller_id = :id
            ORDER BY p.purchase_date DESC
        ");
        $purchasesStmt->execute(['id' => $sellerId]);
        $purchases = $purchasesStmt->fetchAll();

        $paymentsStmt = $pdo->prepare("
            SELECT 
                pay.*,
                p.receipt_no,
                DATE_FORMAT(pay.payment_date, '%d-%m-%Y %h:%i %p') AS formatted_date
            FROM payments pay
            LEFT JOIN purchases p ON pay.purchase_id = p.id
            WHERE pay.seller_id = :id
            ORDER BY pay.payment_date DESC
        ");
        $paymentsStmt->execute(['id' => $sellerId]);
        $payments = $paymentsStmt->fetchAll();

        jsonResponse([
            'success'   => true,
            'seller'    => $seller,
            'purchases' => $purchases,
            'payments'  => $payments
        ]);
    }

    if (!empty($query)) {
        // Autocomplete search by name, mobile, or village
        $stmt = $pdo->prepare("
            SELECT id, name, mobile, village, total_purchases_count, total_weight_kg, total_amount, total_paid, balance_due
            FROM sellers 
            WHERE name LIKE :q1 OR mobile LIKE :q2 OR village LIKE :q3
            ORDER BY total_purchases_count DESC, name ASC
            LIMIT 15
        ");
        $searchTerm = "%{$query}%";
        $stmt->execute(['q1' => $searchTerm, 'q2' => $searchTerm, 'q3' => $searchTerm]);
        $results = $stmt->fetchAll();
        jsonResponse(['success' => true, 'sellers' => $results]);
    }

    // List all sellers
    $filterBalance = $_GET['balance_only'] ?? null;
    $sql = "SELECT * FROM sellers";
    if ($filterBalance === 'true' || $filterBalance === '1') {
        $sql .= " WHERE balance_due > 0";
    }
    $sql .= " ORDER BY balance_due DESC, name ASC";

    $stmt = $pdo->query($sql);
    $sellers = $stmt->fetchAll();

    $summaryStmt = $pdo->query("
        SELECT 
            COUNT(id) AS total_sellers,
            COALESCE(SUM(balance_due), 0) AS total_outstanding_balance,
            COALESCE(SUM(total_amount), 0) AS total_procured_value,
            COALESCE(SUM(total_weight_kg), 0) AS total_weight_kg
        FROM sellers
    ");
    $summary = $summaryStmt->fetch();

    jsonResponse([
        'success' => true,
        'sellers' => $sellers,
        'summary' => $summary
    ]);
}

if ($method === 'POST') {
    $data = getJsonInput();
    $name = trim($data['name'] ?? '');
    $mobile = trim($data['mobile'] ?? '');
    $village = trim($data['village'] ?? '');
    $notes = trim($data['notes'] ?? '');

    if (empty($name)) {
        jsonResponse(['success' => false, 'error' => 'Seller name is required'], 422);
    }

    if (!empty($mobile)) {
        $checkStmt = $pdo->prepare("SELECT id FROM sellers WHERE mobile = :mobile");
        $checkStmt->execute(['mobile' => $mobile]);
        $existing = $checkStmt->fetch();
        if ($existing) {
            jsonResponse([
                'success' => false,
                'error'   => 'A seller with this mobile number already exists',
                'seller_id' => $existing['id']
            ], 409);
        }
    }

    $stmt = $pdo->prepare("
        INSERT INTO sellers (name, mobile, village, notes)
        VALUES (:name, :mobile, :village, :notes)
    ");
    $stmt->execute([
        'name'    => $name,
        'mobile'  => $mobile,
        'village' => $village,
        'notes'   => $notes
    ]);
    $newId = (int)$pdo->lastInsertId();

    logAudit($pdo, 'seller', $newId, 'create', 'Added new seller manually', ['name' => $name, 'mobile' => $mobile]);

    jsonResponse([
        'success'   => true,
        'seller_id' => $newId,
        'message'   => 'Seller registered successfully'
    ], 201);
}

if ($method === 'PUT') {
    $sellerId = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if (!$sellerId) {
        jsonResponse(['success' => false, 'error' => 'Seller ID required'], 400);
    }

    $data = getJsonInput();
    $name = trim($data['name'] ?? '');
    $mobile = trim($data['mobile'] ?? '');
    $village = trim($data['village'] ?? '');
    $notes = trim($data['notes'] ?? '');

    if (empty($name)) {
        jsonResponse(['success' => false, 'error' => 'Seller name is required'], 422);
    }

    if (!empty($mobile)) {
        $checkStmt = $pdo->prepare("SELECT id FROM sellers WHERE mobile = :mobile AND id != :id");
        $checkStmt->execute(['mobile' => $mobile, 'id' => $sellerId]);
        if ($checkStmt->fetch()) {
            jsonResponse(['success' => false, 'error' => 'Another seller already uses this mobile number'], 409);
        }
    }

    $stmt = $pdo->prepare("
        UPDATE sellers 
        SET name = :name, mobile = :mobile, village = :village, notes = :notes 
        WHERE id = :id
    ");
    $stmt->execute([
        'name'    => $name,
        'mobile'  => $mobile,
        'village' => $village,
        'notes'   => $notes,
        'id'      => $sellerId
    ]);

    logAudit($pdo, 'seller', $sellerId, 'update', 'Updated seller details', $data);

    jsonResponse(['success' => true, 'message' => 'Seller updated successfully']);
}

if ($method === 'DELETE') {
    $sellerId = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if (!$sellerId) {
        jsonResponse(['success' => false, 'error' => 'Seller ID required'], 400);
    }

    $check = $pdo->prepare("SELECT COUNT(*) FROM purchases WHERE seller_id = :id");
    $check->execute(['id' => $sellerId]);
    $count = (int)$check->fetchColumn();

    if ($count > 0) {
        jsonResponse([
            'success' => false,
            'error'   => "Cannot delete seller with {$count} existing purchase transactions. Delete transactions first."
        ], 400);
    }

    $stmt = $pdo->prepare("DELETE FROM sellers WHERE id = :id");
    $stmt->execute(['id' => $sellerId]);

    logAudit($pdo, 'seller', $sellerId, 'delete', 'Deleted seller record');

    jsonResponse(['success' => true, 'message' => 'Seller deleted successfully']);
}
