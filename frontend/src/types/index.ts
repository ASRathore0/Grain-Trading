// src/types/index.ts - Core Data Interfaces

export type Language = 'hi' | 'en';

export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Other';
export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Pending';

export interface PacketEntry {
  serial_no: number;
  weight: number; // in kg e.g. 56.500
}

export interface PurchasePacket {
  id?: number;
  purchase_id?: number;
  serial_no: number;
  packet_weight: number | string;
  rate_applied: number | string;
  packet_amount: number | string;
}

export interface Purchase {
  id: number;
  receipt_no: string;
  seller_id: number;
  seller_name: string;
  seller_mobile: string;
  seller_village: string;
  grain_type: string;
  deal_rate: number | string;
  total_packets: number;
  gross_weight: number | string;
  deduction_weight: number | string;
  net_weight: number | string;
  total_amount: number | string;
  paid_amount: number | string;
  balance_amount: number | string;
  payment_mode: PaymentMode;
  payment_status: PaymentStatus;
  notes?: string;
  purchase_date: string;
  purchase_time_formatted?: string;
  purchase_date_formatted?: string;
  formatted_date?: string;
  packets?: PurchasePacket[];
  payments?: PaymentRecord[];
}

export interface PaymentRecord {
  id: number;
  purchase_id?: number;
  seller_id?: number;
  receipt_no?: string;
  amount: number | string;
  payment_mode: PaymentMode | string;
  notes?: string;
  payment_date?: string;
  formatted_date?: string;
}

export interface Seller {
  id: number;
  name: string;
  mobile: string;
  village: string;
  notes?: string;
  total_purchases_count: number;
  total_weight_kg: number | string;
  total_amount: number | string;
  total_paid: number | string;
  balance_due: number | string;
  created_at?: string;
}

export interface BusinessSettings {
  business_name: string;
  proprietor_name: string;
  gstin: string;
  mobile_primary: string;
  mobile_secondary: string;
  address: string;
  default_language: Language;
  default_unit: 'kg' | 'quintal';
  receipt_prefix: string;
  upi_id: string;
  grains_list?: string;
  grains_list_array?: string[];
  receipt_footer?: string;
}

export interface DashboardStats {
  total_purchases_amount: number;
  total_net_weight_kg: number;
  total_quintals: number;
  total_gross_weight_kg: number;
  sellers_visited_count: number;
  total_amount_paid: number;
  total_pending_balance: number;
  total_transactions_count: number;
  total_packets_count: number;
  period_label: string;
  filter: string;
}

export interface OfflinePurchaseItem {
  offline_id: string;
  seller_name: string;
  seller_mobile: string;
  seller_village: string;
  grain_type: string;
  deal_rate: number;
  packets: number[];
  deduction_weight: number;
  paid_amount: number;
  payment_mode: PaymentMode;
  notes: string;
  purchase_date: string;
  timestamp: number;
}
