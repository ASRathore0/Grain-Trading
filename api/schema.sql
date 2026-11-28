-- Grain Trader Database Schema
CREATE DATABASE IF NOT EXISTS `grain_trader_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `grain_trader_db`;

-- Settings table
CREATE TABLE IF NOT EXISTS `settings` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `key` VARCHAR(100) NOT NULL UNIQUE,
  `value` TEXT NOT NULL,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Sellers table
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
  INDEX `idx_seller_name` (`name`),
  INDEX `idx_seller_mobile` (`mobile`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Purchases table
CREATE TABLE IF NOT EXISTS `purchases` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `receipt_no` VARCHAR(50) NOT NULL UNIQUE,
  `seller_id` INT NOT NULL,
  `seller_name` VARCHAR(150) NOT NULL,
  `seller_mobile` VARCHAR(20) DEFAULT '',
  `seller_village` VARCHAR(255) DEFAULT '',
  `grain_type` VARCHAR(100) NOT NULL,
  `deal_rate` DECIMAL(10, 2) NOT NULL,
  `total_packets` INT NOT NULL DEFAULT 0,
  `gross_weight` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  `deduction_weight` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  `net_weight` DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  `total_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `paid_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `balance_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `payment_mode` ENUM('Cash', 'UPI', 'Bank Transfer', 'Other') DEFAULT 'Cash',
  `payment_status` ENUM('Paid', 'Partially Paid', 'Pending') NOT NULL DEFAULT 'Pending',
  `notes` TEXT DEFAULT NULL,
  `purchase_date` DATETIME NOT NULL,
  `is_synced` TINYINT(1) DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_receipt_no` (`receipt_no`),
  INDEX `idx_purchase_seller` (`seller_id`),
  INDEX `idx_purchase_date` (`purchase_date`),
  INDEX `idx_payment_status` (`payment_status`),
  CONSTRAINT `fk_purchase_seller` FOREIGN KEY (`seller_id`) REFERENCES `sellers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Purchase Packets table
CREATE TABLE IF NOT EXISTS `purchase_packets` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `purchase_id` INT NOT NULL,
  `serial_no` INT NOT NULL,
  `packet_weight` DECIMAL(8, 3) NOT NULL,
  `rate_applied` DECIMAL(10, 2) NOT NULL,
  `packet_amount` DECIMAL(10, 2) NOT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_packet_purchase` (`purchase_id`),
  CONSTRAINT `fk_packet_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Payments table (records every payment installment)
CREATE TABLE IF NOT EXISTS `payments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `purchase_id` INT NOT NULL,
  `seller_id` INT NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `payment_mode` ENUM('Cash', 'UPI', 'Bank Transfer', 'Other') DEFAULT 'Cash',
  `notes` VARCHAR(255) DEFAULT '',
  `payment_date` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_payment_purchase` (`purchase_id`),
  INDEX `idx_payment_seller` (`seller_id`),
  CONSTRAINT `fk_payment_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_payment_seller` FOREIGN KEY (`seller_id`) REFERENCES `sellers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Audit Logs table
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `entity_type` VARCHAR(50) NOT NULL,
  `entity_id` INT NOT NULL,
  `action` VARCHAR(50) NOT NULL,
  `reason` VARCHAR(255) DEFAULT '',
  `details` LONGTEXT DEFAULT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
