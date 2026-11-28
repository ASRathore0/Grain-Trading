-- Migration 001: Initial Core Schema
-- Safe idempotency: Uses CREATE TABLE IF NOT EXISTS

CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `key` VARCHAR(100) NOT NULL UNIQUE,
  `value` TEXT NOT NULL,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `sellers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `mobile` VARCHAR(20) NOT NULL UNIQUE,
  `village` VARCHAR(255) DEFAULT '',
  `notes` TEXT DEFAULT NULL,
  `total_purchases_count` INT DEFAULT 0,
  `total_weight_kg` DECIMAL(12, 3) DEFAULT 0.000,
  `total_amount` DECIMAL(12, 2) DEFAULT 0.00,
  `total_paid` DECIMAL(12, 2) DEFAULT 0.00,
  `balance_due` DECIMAL(12, 2) DEFAULT 0.00,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_seller_mobile` (`mobile`),
  INDEX `idx_seller_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `purchases` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `offline_id` VARCHAR(100) DEFAULT NULL UNIQUE,
  `receipt_no` VARCHAR(50) NOT NULL UNIQUE,
  `seller_id` INT NOT NULL,
  `seller_name` VARCHAR(150) NOT NULL,
  `seller_mobile` VARCHAR(20) DEFAULT '',
  `seller_village` VARCHAR(255) DEFAULT '',
  `purchase_date` DATE NOT NULL,
  `purchase_time` TIME NOT NULL,
  `grain_type` VARCHAR(100) NOT NULL,
  `deal_rate` DECIMAL(10, 2) NOT NULL,
  `total_packets` INT NOT NULL DEFAULT 0,
  `gross_weight` DECIMAL(12, 3) NOT NULL,
  `deduction_weight` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  `net_weight` DECIMAL(12, 3) NOT NULL,
  `total_amount` DECIMAL(12, 2) NOT NULL,
  `paid_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `balance_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `payment_mode` ENUM('Cash', 'UPI', 'Bank Transfer', 'Other') DEFAULT 'Cash',
  `payment_status` ENUM('Paid', 'Partially Paid', 'Pending') NOT NULL DEFAULT 'Pending',
  `notes` TEXT DEFAULT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`seller_id`) REFERENCES `sellers`(`id`) ON DELETE RESTRICT,
  INDEX `idx_purchase_date` (`purchase_date`),
  INDEX `idx_receipt_no` (`receipt_no`),
  INDEX `idx_payment_status` (`payment_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `purchase_packets` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `purchase_id` INT NOT NULL,
  `serial_no` INT NOT NULL DEFAULT 1,
  `packet_weight` DECIMAL(8, 3) NOT NULL,
  `rate_applied` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `packet_amount` DECIMAL(10, 2) NOT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`purchase_id`) REFERENCES `purchases`(`id`) ON DELETE CASCADE,
  INDEX `idx_purchase_packet` (`purchase_id`, `serial_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `purchase_id` INT NOT NULL,
  `seller_id` INT NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `payment_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `payment_mode` ENUM('Cash', 'UPI', 'Bank Transfer', 'Other') DEFAULT 'Cash',
  `notes` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`purchase_id`) REFERENCES `purchases`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`seller_id`) REFERENCES `sellers`(`id`) ON DELETE RESTRICT,
  INDEX `idx_payment_date` (`payment_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `action` VARCHAR(50) NOT NULL,
  `entity_type` VARCHAR(50) NOT NULL,
  `entity_id` INT NOT NULL,
  `details` TEXT NOT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
