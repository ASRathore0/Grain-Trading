<?php
require_once __DIR__ . '/db.php';
$pdo = Database::getConnection();
$pdo->exec("SET NAMES utf8mb4");

$schema = file_get_contents(__DIR__ . '/schema.sql');
$pdo->exec($schema);

$seed = file_get_contents(__DIR__ . '/seed.sql');
$pdo->exec($seed);

echo "Database reseeded with UTF-8 successfully!\n";
$name = $pdo->query("SELECT seller_name FROM purchases WHERE id=1")->fetchColumn();
echo "Seller 1: " . $name . "\n";
