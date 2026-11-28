<?php
// Root index: serve the single-page application
$html = __DIR__ . '/index.html';
if (file_exists($html)) {
    header('Content-Type: text/html; charset=UTF-8');
    readfile($html);
    exit;
}
?>
