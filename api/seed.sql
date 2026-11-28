-- Grain Trader Initial Seed Data
-- Imported directly into your active database

-- Seed default settings
INSERT INTO `settings` (`key`, `value`) VALUES
('business_name', 'Sujit Tel Mill'),
('proprietor_name', 'Sujit Kumar'),
('gstin', '09AABCU9603R1ZM'),
('mobile_primary', '9876543210'),
('mobile_secondary', '9412345678'),
('address', 'Near Krishi Mandi Gate, Station Road, Hathras (U.P.) - 204101'),
('default_language', 'hi'),
('default_unit', 'kg'),
('receipt_prefix', 'STM-2026'),
('upi_id', '9876543210@upi'),
('grains_list', '["Wheat (गेहूं)", "Rice (चावल)", "Paddy (धान)", "Maize (मक्का)", "Mustard (सरसों)", "Barley (जौ)", "Gram (चना)", "Soyabean (सोयाबीन)"]'),
('receipt_footer', 'नोट: माल की तौल मौके पर विक्रेता की संतुष्टि के उपरांत की गई है।')
ON DUPLICATE KEY UPDATE `value`=VALUES(`value`);

-- Truncate existing sample data for clean reseed
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE `audit_logs`;
TRUNCATE TABLE `payments`;
TRUNCATE TABLE `purchase_packets`;
TRUNCATE TABLE `purchases`;
TRUNCATE TABLE `sellers`;
SET FOREIGN_KEY_CHECKS = 1;

-- Seed sample realistic sellers
INSERT INTO `sellers` (`id`, `name`, `mobile`, `village`, `notes`, `total_purchases_count`, `total_weight_kg`, `total_amount`, `total_paid`, `balance_due`) VALUES
(1, 'रामेश्वर प्रसाद (Rameshwar Prasad)', '9837123456', 'दौलतपुर कलां (Daulatpur Kalan)', 'नियमित गेहूं और सरसों विक्रेता', 2, 854.500, 21875.25, 20000.00, 1875.25),
(2, 'सत्यपाल सिंह (Satyapal Singh)', '9837234567', 'नगला बीच (Nagla Beech)', 'बड़ा किसान, 40 बीघा जोत', 1, 1245.000, 30813.75, 30813.75, 0.00),
(3, 'महेश चन्द्र शर्मा (Mahesh Sharma)', '9837345678', 'सासनी देहात (Sasni Dehat)', 'धान एवं मक्का विक्रेता', 1, 620.500, 14271.50, 10000.00, 4271.50),
(4, 'हरिओम यादव (Hariom Yadav)', '9837456789', 'मुरसान (Mursan)', 'सरसों की अच्छी फसल', 1, 412.000, 23072.00, 23072.00, 0.00),
(5, 'दिनेश कुमार (Dinesh Kumar)', '9837567890', 'चंदपा (Chandpa)', '', 0, 0.000, 0.00, 0.00, 0.00);

-- Seed sample realistic purchases
INSERT INTO `purchases` (`id`, `receipt_no`, `seller_id`, `seller_name`, `seller_mobile`, `seller_village`, `grain_type`, `deal_rate`, `total_packets`, `gross_weight`, `deduction_weight`, `net_weight`, `total_amount`, `paid_amount`, `balance_amount`, `payment_mode`, `payment_status`, `notes`, `purchase_date`) VALUES
(1, 'STM-2026-0001', 1, 'रामेश्वर प्रसाद (Rameshwar Prasad)', '9837123456', 'दौलतपुर कलां (Daulatpur Kalan)', 'Wheat (गेहूं)', 24.75, 6, 362.500, 1.000, 361.500, 8947.13, 8000.00, 947.13, 'Cash', 'Partially Paid', 'घर पर तौल की गई। प्रथम किस्त नकद दी।', '2026-11-28 10:15:00'),
(2, 'STM-2026-0002', 2, 'सत्यपाल सिंह (Satyapal Singh)', '9837234567', 'नगला बीच (Nagla Beech)', 'Wheat (गेहूं)', 24.75, 20, 1247.000, 2.000, 1245.000, 30813.75, 30813.75, 0.00, 'UPI', 'Paid', 'पूरा भुगतान फोनपे द्वारा तुरंत किया गया।', '2026-11-28 12:40:00'),
(3, 'STM-2026-0003', 3, 'महेश चन्द्र शर्मा (Mahesh Sharma)', '9837345678', 'सासनी देहात (Sasni Dehat)', 'Paddy (धान)', 23.00, 10, 621.500, 1.000, 620.500, 14271.50, 10000.00, 4271.50, 'Cash', 'Partially Paid', 'बाकी भुगतान अगली फेरी पर तय।', '2026-11-28 15:20:00'),
(4, 'STM-2026-0004', 4, 'हरिओम यादव (Hariom Yadav)', '9837456789', 'मुरसान (Mursan)', 'Mustard (सरसों)', 56.00, 8, 412.500, 0.500, 412.000, 23072.00, 23072.00, 0.00, 'Bank Transfer', 'Paid', 'बैंक खाते में सीधे ट्रांसफर किया।', '2026-11-27 16:10:00'),
(5, 'STM-2026-0005', 1, 'रामेश्वर प्रसाद (Rameshwar Prasad)', '9837123456', 'दौलतपुर कलां (Daulatpur Kalan)', 'Mustard (सरसों)', 55.50, 9, 493.500, 0.500, 493.000, 27361.50, 26433.38, 928.12, 'Cash', 'Partially Paid', 'पुराना हिसाब भी साथ में समायोजित।', '2026-11-26 11:30:00');

-- Seed packets for purchase 1
INSERT INTO `purchase_packets` (`purchase_id`, `serial_no`, `packet_weight`, `rate_applied`, `packet_amount`) VALUES
(1, 1, 56.500, 24.75, 1398.38),
(1, 2, 58.500, 24.75, 1447.88),
(1, 3, 61.500, 24.75, 1522.13),
(1, 4, 57.500, 24.75, 1423.13),
(1, 5, 66.000, 24.75, 1633.50),
(1, 6, 61.500, 24.75, 1522.13),
(2, 1, 62.500, 24.75, 1546.88),
(2, 2, 63.000, 24.75, 1559.25),
(2, 3, 62.000, 24.75, 1534.50),
(2, 4, 61.500, 24.75, 1522.13),
(2, 5, 62.800, 24.75, 1554.30),
(3, 1, 62.000, 23.00, 1426.00),
(3, 2, 62.500, 23.00, 1437.50),
(3, 3, 61.500, 23.00, 1414.50),
(4, 1, 51.500, 56.00, 2884.00),
(4, 2, 52.000, 56.00, 2912.00),
(5, 1, 55.000, 55.50, 3052.50),
(5, 2, 54.500, 55.50, 3024.75);

-- Seed payments history
INSERT INTO `payments` (`purchase_id`, `seller_id`, `amount`, `payment_mode`, `notes`, `payment_date`) VALUES
(1, 1, 8000.00, 'Cash', 'खरीद के समय नकद भुगतान', '2026-11-28 10:20:00'),
(2, 2, 30813.75, 'UPI', 'पूर्ण भुगतान फोनपे से', '2026-11-28 12:45:00'),
(3, 3, 10000.00, 'Cash', 'अग्रिम नकद', '2026-11-28 15:25:00'),
(4, 4, 23072.00, 'Bank Transfer', 'NEFT ट्रांसफर संदर्भ: N281140938', '2026-11-27 16:15:00'),
(5, 1, 26433.38, 'Cash', 'नकद भुगतान', '2026-11-26 11:35:00');
