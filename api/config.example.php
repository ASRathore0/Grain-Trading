<?php
// api/config.example.php - Example database configuration for Hostinger production
// Duplicate this file as api/config.php on your server and fill in your Hostinger MySQL details.

return [
    'DB_HOST' => 'localhost',              // Hostinger MySQL host (usually localhost)
    'DB_PORT' => '3306',
    'DB_NAME' => 'u123456789_grain_db',    // Your Hostinger database name
    'DB_USER' => 'u123456789_grain_user',  // Your Hostinger database user
    'DB_PASS' => 'YourStrongDbPassword123!', // Your Hostinger database user password
];
