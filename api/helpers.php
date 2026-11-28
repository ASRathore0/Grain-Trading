<?php
// api/helpers.php - Core helper functions
declare(strict_types=1);

// Send CORS headers
function sendCorsHeaders(): void {
    header("Access-Control-Allow-Origin: *");
    header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
    header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
    
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit;
    }
}

// JSON Response Helper
function jsonResponse(array $data, int $statusCode = 200): void {
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

// Read JSON input body
function getJsonInput(): array {
    $raw = file_get_contents('php://input');
    if (empty($raw)) {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

// Generate unique sequential receipt number
function generateReceiptNo(PDO $pdo, string $prefix = 'STM-2026'): string {
    // Lock or query the latest receipt with prefix
    $stmt = $pdo->prepare("SELECT receipt_no FROM purchases WHERE receipt_no LIKE :prefix ORDER BY id DESC LIMIT 1");
    $stmt->execute(['prefix' => $prefix . '-%']);
    $lastReceipt = $stmt->fetchColumn();

    if ($lastReceipt) {
        // Extract sequence number
        $parts = explode('-', $lastReceipt);
        $lastSeq = (int)end($parts);
        $nextSeq = $lastSeq + 1;
    } else {
        $nextSeq = 1;
    }

    return sprintf("%s-%04d", $prefix, $nextSeq);
}

// Log action to audit_logs
function logAudit(PDO $pdo, string $entityType, int $entityId, string $action, string $reason = '', $details = null): void {
    try {
        $stmt = $pdo->prepare("
            INSERT INTO audit_logs (entity_type, entity_id, action, reason, details)
            VALUES (:type, :id, :action, :reason, :details)
        ");
        $stmt->execute([
            'type'    => $entityType,
            'id'      => $entityId,
            'action'  => $action,
            'reason'  => $reason,
            'details' => $details ? (is_string($details) ? $details : json_encode($details, JSON_UNESCAPED_UNICODE)) : null,
        ]);
    } catch (Exception $e) {
        // Suppress audit log errors so main transaction continues
        error_log("Audit log failed: " . $e->getMessage());
    }
}

// Recalculate seller statistics
function updateSellerTotals(PDO $pdo, int $sellerId): void {
    $stmt = $pdo->prepare("
        SELECT 
            COUNT(id) AS total_count,
            COALESCE(SUM(net_weight), 0) AS total_weight,
            COALESCE(SUM(total_amount), 0) AS total_amount,
            COALESCE(SUM(paid_amount), 0) AS total_paid,
            COALESCE(SUM(balance_amount), 0) AS balance_due
        FROM purchases 
        WHERE seller_id = :seller_id
    ");
    $stmt->execute(['seller_id' => $sellerId]);
    $totals = $stmt->fetch();

    $update = $pdo->prepare("
        UPDATE sellers 
        SET 
            total_purchases_count = :total_count,
            total_weight_kg = :total_weight,
            total_amount = :total_amount,
            total_paid = :total_paid,
            balance_due = :balance_due
        WHERE id = :seller_id
    ");
    $update->execute([
        'total_count'  => (int)$totals['total_count'],
        'total_weight' => (float)$totals['total_weight'],
        'total_amount' => (float)$totals['total_amount'],
        'total_paid'   => (float)$totals['total_paid'],
        'balance_due'  => (float)$totals['balance_due'],
        'seller_id'    => $sellerId,
    ]);
}
