-- Migration 003: Fix column names in purchase_packets and payments
-- Resolves '1054 Unknown column serial_no in INSERT INTO'

ALTER TABLE `purchase_packets` ADD COLUMN `serial_no` INT NOT NULL DEFAULT 1 AFTER `purchase_id`;
ALTER TABLE `purchase_packets` ADD COLUMN `rate_applied` DECIMAL(10, 2) NOT NULL DEFAULT 0.00 AFTER `packet_weight`;
ALTER TABLE `payments` ADD COLUMN `notes` VARCHAR(255) DEFAULT '' AFTER `payment_mode`;
