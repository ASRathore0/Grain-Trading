<?php
// api/migrate.php - Zero Data Loss Database Migration Runner
declare(strict_types=1);

require_once __DIR__ . '/db.php';

$isCli = (php_sapi_name() === 'cli');

// Check security token if called via HTTP
if (!$isCli) {
    header('Content-Type: application/json; charset=utf-8');
    
    // Check optional secret from config or query
    $configFile = __DIR__ . '/config.php';
    $config = file_exists($configFile) ? (include $configFile) : [];
    $expectedSecret = getenv('MIGRATION_SECRET') ?: ($config['MIGRATION_SECRET'] ?? '');

    if (!empty($expectedSecret)) {
        $providedSecret = $_GET['secret'] ?? $_POST['secret'] ?? ($_SERVER['HTTP_X_MIGRATION_SECRET'] ?? '');
        if ($providedSecret !== $expectedSecret) {
            http_response_code(403);
            echo json_encode(['success' => false, 'error' => 'Unauthorized: Invalid migration secret'], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }
}

try {
    $pdo = Database::getConnection();

    // 1. Ensure migrations table exists
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `schema_migrations` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `migration` VARCHAR(255) NOT NULL UNIQUE,
            `batch` INT NOT NULL DEFAULT 1,
            `applied_at` DATETIME DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

    // 2. Fetch already executed migrations
    $stmt = $pdo->query("SELECT `migration` FROM `schema_migrations`");
    $appliedMigrations = $stmt->fetchAll(PDO::FETCH_COLUMN);

    // Get current batch number
    $batchStmt = $pdo->query("SELECT COALESCE(MAX(`batch`), 0) + 1 FROM `schema_migrations`");
    $currentBatch = (int)$batchStmt->fetchColumn();

    // 3. Scan migrations directory
    $migrationsDir = __DIR__ . '/migrations';
    if (!is_dir($migrationsDir)) {
        throw new Exception("Migrations directory not found at: {$migrationsDir}");
    }

    $files = scandir($migrationsDir);
    $sqlFiles = array_filter($files, fn($f) => str_ends_with($f, '.sql'));
    sort($sqlFiles);

    $executed = [];
    $skipped = [];

    foreach ($sqlFiles as $file) {
        if (in_array($file, $appliedMigrations, true)) {
            $skipped[] = $file;
            continue;
        }

        $filePath = $migrationsDir . '/' . $file;
        $sqlContent = file_get_contents($filePath);
        if ($sqlContent === false) {
            throw new Exception("Cannot read migration file: {$file}");
        }

        // Split into separate statements by semicolon
        // Strip SQL comments
        $lines = explode("\n", $sqlContent);
        $cleanSql = '';
        foreach ($lines as $line) {
            $trimmed = trim($line);
            if (str_starts_with($trimmed, '--') || str_starts_with($trimmed, '/*')) {
                continue;
            }
            $cleanSql .= $line . "\n";
        }

        $statements = array_filter(
            array_map('trim', explode(';', $cleanSql)),
            fn($q) => !empty($q)
        );

        try {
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

            // Record execution
            $recordStmt = $pdo->prepare("INSERT INTO `schema_migrations` (`migration`, `batch`) VALUES (:migration, :batch)");
            $recordStmt->execute([
                ':migration' => $file,
                ':batch' => $currentBatch,
            ]);

            $executed[] = $file;
        } catch (Throwable $e) {
            throw new Exception("Error in migration [{$file}]: " . $e->getMessage());
        }
    }

    $response = [
        'success' => true,
        'message' => count($executed) > 0
            ? count($executed) . ' migration(s) executed successfully'
            : 'Database is up to date (no pending migrations)',
        'executed' => $executed,
        'already_applied' => $skipped,
        'batch' => count($executed) > 0 ? $currentBatch : ($currentBatch - 1),
    ];

    if ($isCli) {
        echo "====================================================\n";
        echo "🚀 GRAIN TRADER MIGRATION RUNNER\n";
        echo "====================================================\n";
        if (count($executed) > 0) {
            echo "Applied (" . count($executed) . "):\n";
            foreach ($executed as $mig) {
                echo "  ✅ {$mig}\n";
            }
        } else {
            echo "✨ All migrations are up to date! Nothing to apply.\n";
        }
        echo "Total previously applied: " . count($skipped) . "\n";
        echo "====================================================\n";
    } else {
        echo json_encode($response, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    }
} catch (Throwable $e) {
    if ($isCli) {
        echo "❌ Migration failed: " . $e->getMessage() . "\n";
        exit(1);
    } else {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'error' => $e->getMessage()
        ], JSON_UNESCAPED_UNICODE);
    }
}
