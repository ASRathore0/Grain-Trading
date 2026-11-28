<?php
// api/db.php - Database Connection Configuration
declare(strict_types=1);

ini_set('display_errors', '0');
error_reporting(E_ALL);

class Database {
    private static ?PDO $pdo = null;

    public static function getConnection(): PDO {
        if (self::$pdo === null) {
            // Load production config file if present (e.g. for Hostinger)
            $configFile = __DIR__ . '/config.php';
            $config = file_exists($configFile) ? (include $configFile) : [];
            if (!is_array($config)) {
                $config = [];
            }

            $host = getenv('DB_HOST') ?: ($config['DB_HOST'] ?? '127.0.0.1');
            $port = getenv('DB_PORT') ?: ($config['DB_PORT'] ?? '3306');
            $db   = getenv('DB_NAME') ?: ($config['DB_NAME'] ?? 'grain_trader_db');
            $user = getenv('DB_USER') ?: ($config['DB_USER'] ?? 'root');
            $pass = getenv('DB_PASS') !== false ? getenv('DB_PASS') : ($config['DB_PASS'] ?? '');
            $charset = 'utf8mb4';

            $dsn = "mysql:host={$host};port={$port};dbname={$db};charset={$charset}";
            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => true, // Allows multiple placeholder occurrences safely
                PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
            ];

            try {
                self::$pdo = new PDO($dsn, $user, $pass, $options);
            } catch (PDOException $e) {
                http_response_code(500);
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode([
                    'success' => false,
                    'error'   => 'Database connection failed: ' . $e->getMessage()
                ], JSON_UNESCAPED_UNICODE);
                exit;
            }
        }
        return self::$pdo;
    }
}
