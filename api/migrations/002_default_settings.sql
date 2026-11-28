-- Migration 002: Default Settings Seed
-- Uses INSERT IGNORE so if a setting already exists, it is untouched (Zero Data Loss)

INSERT IGNORE INTO `settings` (`key`, `value`) VALUES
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
('receipt_footer', 'नोट: माल की तौल मौके पर विक्रेता की संतुष्टि के उपरांत की गई है।');
