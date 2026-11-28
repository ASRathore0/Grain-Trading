<?php
// api/settings.php - Business Settings & Backup Management
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/helpers.php';

sendCorsHeaders();

$pdo = Database::getConnection();
$method = $_SERVER['REQUEST_METHOD'];

// Backup / Export Database
if (isset($_GET['action']) && $_GET['action'] === 'backup') {
    $backupData = [
        'generated_at' => date('Y-m-d H:i:s'),
        'version'      => '1.0.0',
        'settings'     => $pdo->query("SELECT * FROM settings")->fetchAll(),
        'sellers'      => $pdo->query("SELECT * FROM sellers")->fetchAll(),
        'purchases'    => $pdo->query("SELECT * FROM purchases")->fetchAll(),
        'packets'      => $pdo->query("SELECT * FROM purchase_packets")->fetchAll(),
        'payments'     => $pdo->query("SELECT * FROM payments")->fetchAll(),
    ];

    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename=grain_trader_backup_' . date('Ymd_His') . '.json');
    echo json_encode($backupData, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    exit;
}

// Reset Demo Data
if (isset($_GET['action']) && $_GET['action'] === 'reset_demo' && $method === 'POST') {
    $seedFile = __DIR__ . '/seed.sql';
    if (file_exists($seedFile)) {
        $sql = file_get_contents($seedFile);
        $pdo->exec($sql);
        jsonResponse(['success' => true, 'message' => 'Demo data reset successfully']);
    } else {
        jsonResponse(['success' => false, 'error' => 'Seed file not found'], 404);
    }
}

if ($method === 'GET') {
    $stmt = $pdo->query("SELECT `key`, `value` FROM settings");
    $settings = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);

    // Decode grains_list if json
    if (isset($settings['grains_list'])) {
        $decoded = json_decode($settings['grains_list'], true);
        $settings['grains_list_array'] = is_array($decoded) ? $decoded : [];
    }

    jsonResponse(['success' => true, 'settings' => $settings]);
}

if ($method === 'POST') {
    $data = getJsonInput();

    if (empty($data)) {
        jsonResponse(['success' => false, 'error' => 'No settings payload provided'], 422);
    }

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare("
            INSERT INTO settings (`key`, `value`) 
            VALUES (:key, :value)
            ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)
        ");

        foreach ($data as $key => $val) {
            if ($key === 'grains_list_array') continue;
            
            $valStr = is_array($val) ? json_encode($val, JSON_UNESCAPED_UNICODE) : (string)$val;
            $stmt->execute(['key' => $key, 'value' => $valStr]);
        }

        logAudit($pdo, 'settings', 1, 'update', 'Updated business settings', $data);

        $pdo->commit();
        jsonResponse(['success' => true, 'message' => 'Settings saved successfully']);

    } catch (Exception $e) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'error' => 'Failed to save settings: ' . $e->getMessage()], 500);
    }
}
