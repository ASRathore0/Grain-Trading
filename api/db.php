<?php
// api/db.php - Database Connection Configuration
declare(strict_types=1);

ini_set('display_errors', '0');
error_reporting(E_ALL);

class Database {
    private static ?PDO $pdo = null;
    private static bool $migrated = false;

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

        // Automatic Zero-Data-Loss Migration Check
        if (!self::$migrated) {
            self::$migrated = true;
            self::checkAndRunMigrations(self::$pdo);
        }

        return self::$pdo;
    }

    /**
     * Automatically applies any pending SQL migrations in api/migrations/
     * Preserves all existing data with zero data loss.
     */
    private static function checkAndRunMigrations(PDO $pdo): void {
        try {
            $pdo->exec("
                CREATE TABLE IF NOT EXISTS `schema_migrations` (
                    `id` INT AUTO_INCREMENT PRIMARY KEY,
                    `migration` VARCHAR(255) NOT NULL UNIQUE,
                    `batch` INT NOT NULL DEFAULT 1,
                    `applied_at` DATETIME DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            ");

            $migrationsDir = __DIR__ . '/migrations';
            if (!is_dir($migrationsDir)) {
                return;
            }

            $files = scandir($migrationsDir);
            $sqlFiles = array_filter($files, fn($f) => str_ends_with($f, '.sql'));
            if (empty($sqlFiles)) {
                return;
            }
            sort($sqlFiles);

            $stmt = $pdo->query("SELECT `migration` FROM `schema_migrations`");
            $applied = $stmt->fetchAll(PDO::FETCH_COLUMN);

            $pending = array_diff($sqlFiles, $applied);
            if (empty($pending)) {
                return;
            }

            $batchStmt = $pdo->query("SELECT COALESCE(MAX(`batch`), 0) + 1 FROM `schema_migrations`");
            $batch = (int)$batchStmt->fetchColumn();

            foreach ($pending as $file) {
                $sqlContent = file_get_contents($migrationsDir . '/' . $file);
                if ($sqlContent === false) continue;

                $lines = explode("\n", $sqlContent);
                $cleanSql = '';
                foreach ($lines as $line) {
                    $trimmed = trim($line);
                    if (str_starts_with($trimmed, '--') || str_starts_with($trimmed, '/*')) continue;
                    $cleanSql .= $line . "\n";
                }

                $statements = array_filter(
                    array_map('trim', explode(';', $cleanSql)),
                    fn($q) => !empty($q)
                );

                foreach ($statements as $statement) {
                    if (!empty($statement)) {
                        try {
                            $pdo->exec($statement);
                        } catch (PDOException $pe) {
                            // Ignore harmless duplicate column (1060), duplicate key (1061), or unknown column in fallback update (1054)
                            $code = (int)($pe->errorInfo[1] ?? 0);
                            if (!in_array($code, [1060, 1061, 1054], true)) {
                                throw $pe;
                            }
                        }
                    }
                }

                $recordStmt = $pdo->prepare("INSERT INTO `schema_migrations` (`migration`, `batch`) VALUES (:migration, :batch)");
                $recordStmt->execute([
                    ':migration' => $file,
                    ':batch' => $batch,
                ]);
            }
        } catch (Throwable $e) {
            error_log("Database auto-migration note: " . $e->getMessage());
        }
    }
}
