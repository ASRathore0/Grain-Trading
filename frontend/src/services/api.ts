// src/services/api.ts - Backend API Client & Offline Sync Queue

import {
  BusinessSettings,
  DashboardStats,
  OfflinePurchaseItem,
  Purchase,
  Seller,
} from '../types';

const API_BASE = '/api';

const OFFLINE_QUEUE_KEY = 'grain_trader_offline_queue_v1';

export const api = {
  // 1. Dashboard
  async getDashboard(filter = 'today', customDate?: string, startDate?: string, endDate?: string) {
    const params = new URLSearchParams({ filter });
    if (customDate) params.append('date', customDate);
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const res = await fetch(`${API_BASE}/dashboard.php?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to load dashboard data');
    return res.json() as Promise<{
      success: boolean;
      filter: string;
      period_label: string;
      current_date: string;
      stats: DashboardStats;
      purchases: Purchase[];
      trends: Array<{ date: string; date_label: string; daily_amount: number; daily_weight: number; transactions_count: number }>;
      grain_breakdown: Array<{ grain_type: string; transactions: number; total_weight_kg: number; total_amount: number }>;
      overall: { all_time_amount: number; all_time_weight_kg: number; all_time_pending_balance: number; total_registered_sellers: number; total_all_purchases: number };
    }>;
  },

  // 2. Sellers
  async searchSellers(query: string) {
    const res = await fetch(`${API_BASE}/sellers.php?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error('Failed to search sellers');
    return res.json() as Promise<{ success: boolean; sellers: Seller[] }>;
  },

  async getSellers(balanceOnly = false) {
    const res = await fetch(`${API_BASE}/sellers.php${balanceOnly ? '?balance_only=true' : ''}`);
    if (!res.ok) throw new Error('Failed to load sellers');
    return res.json() as Promise<{
      success: boolean;
      sellers: Seller[];
      summary: { total_sellers: number; total_outstanding_balance: number; total_procured_value: number; total_weight_kg: number };
    }>;
  },

  async getSeller(id: number) {
    const res = await fetch(`${API_BASE}/sellers.php?id=${id}`);
    if (!res.ok) throw new Error('Failed to load seller details');
    return res.json() as Promise<{
      success: boolean;
      seller: Seller;
      purchases: Purchase[];
      payments: any[];
    }>;
  },

  async createSeller(data: Partial<Seller>) {
    const res = await fetch(`${API_BASE}/sellers.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // 3. Purchases
  async getPurchases(filters: { search?: string; date_from?: string; date_to?: string; grain_type?: string; payment_status?: string; seller_id?: number } = {}) {
    const params = new URLSearchParams();
    if (filters.search) params.append('search', filters.search);
    if (filters.date_from) params.append('date_from', filters.date_from);
    if (filters.date_to) params.append('date_to', filters.date_to);
    if (filters.grain_type && filters.grain_type !== 'all') params.append('grain_type', filters.grain_type);
    if (filters.payment_status && filters.payment_status !== 'all') params.append('payment_status', filters.payment_status);
    if (filters.seller_id) params.append('seller_id', String(filters.seller_id));

    const res = await fetch(`${API_BASE}/purchases.php?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch purchases');
    return res.json() as Promise<{
      success: boolean;
      count: number;
      purchases: Purchase[];
      summary: { total_count: number; total_net_weight: number; total_purchase_amount: number; total_paid_amount: number; total_balance_amount: number };
    }>;
  },

  async getPurchase(idOrReceipt: number | string) {
    const param = typeof idOrReceipt === 'number' ? `id=${idOrReceipt}` : `receipt_no=${encodeURIComponent(idOrReceipt)}`;
    const res = await fetch(`${API_BASE}/purchases.php?${param}`);
    if (!res.ok) throw new Error('Purchase record not found');
    return res.json() as Promise<{
      success: boolean;
      purchase: Purchase;
      packets: Array<{ id: number; serial_no: number; packet_weight: number; rate_applied: number; packet_amount: number }>;
      payments: Array<{ id: number; amount: number; payment_mode: string; notes: string; formatted_date: string }>;
      settings: BusinessSettings;
    }>;
  },

  async createPurchase(purchaseData: {
    seller_name: string;
    seller_mobile?: string;
    seller_village?: string;
    grain_type: string;
    deal_rate: number;
    packets: number[];
    deduction_weight?: number;
    paid_amount?: number;
    payment_mode?: string;
    notes?: string;
    purchase_date?: string;
    idempotency_key?: string;
  }) {
    // Check if browser is online
    if (!navigator.onLine) {
      return this.queueOfflinePurchase(purchaseData);
    }

    try {
      const res = await fetch(`${API_BASE}/purchases.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(purchaseData),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to record purchase');
      }
      return data;
    } catch (err: any) {
      // If network error occurred, fallback to offline queue
      if (err.message.includes('Failed to fetch') || !navigator.onLine) {
        return this.queueOfflinePurchase(purchaseData);
      }
      throw err;
    }
  },

  async updatePurchase(id: number, data: any) {
    const res = await fetch(`${API_BASE}/purchases.php?id=${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  async deletePurchase(id: number) {
    const res = await fetch(`${API_BASE}/purchases.php?id=${id}`, {
      method: 'DELETE',
    });
    return res.json();
  },

  // 4. Payments
  async recordPayment(purchaseId: number, amount: number, paymentMode = 'Cash', notes = '') {
    const res = await fetch(`${API_BASE}/payments.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        purchase_id: purchaseId,
        amount,
        payment_mode: paymentMode,
        notes,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Payment failed');
    }
    return data;
  },

  // 5. Reports
  async getReports(range = 'this_month', startDate?: string, endDate?: string) {
    const params = new URLSearchParams({ range });
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const res = await fetch(`${API_BASE}/reports.php?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to load reports');
    return res.json();
  },

  getReportCsvUrl(range = 'this_month', startDate?: string, endDate?: string) {
    const params = new URLSearchParams({ range, export: 'csv' });
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    return `${API_BASE}/reports.php?${params.toString()}`;
  },

  // 6. Settings
  async getSettings() {
    const res = await fetch(`${API_BASE}/settings.php`);
    if (!res.ok) throw new Error('Failed to load settings');
    return res.json() as Promise<{ success: boolean; settings: BusinessSettings }>;
  },

  async saveSettings(settings: Partial<BusinessSettings>) {
    const res = await fetch(`${API_BASE}/settings.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    return res.json();
  },

  // 7. Offline Queue Operations
  getOfflineQueue(): OfflinePurchaseItem[] {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  queueOfflinePurchase(data: any) {
    const queue = this.getOfflineQueue();
    const offlineId = 'OFFLINE-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const grossWeight = data.packets.reduce((a: number, b: number) => a + Number(b), 0);
    const netWeight = Math.max(0, grossWeight - (data.deduction_weight || 0));
    const totalAmount = Math.round(netWeight * data.deal_rate * 100) / 100;
    const paidAmount = Math.min(totalAmount, data.paid_amount || 0);
    const balanceAmount = Math.max(0, totalAmount - paidAmount);

    const offlineItem: OfflinePurchaseItem = {
      ...data,
      offline_id: offlineId,
      timestamp: Date.now(),
    };

    queue.push(offlineItem);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));

    // Return synthetic response so receipt can be generated immediately offline
    return {
      success: true,
      offline: true,
      purchase_id: Date.now(),
      receipt_no: `OFFLINE-${queue.length}`,
      seller_id: 0,
      summary: {
        total_packets: data.packets.length,
        gross_weight: grossWeight,
        deduction: data.deduction_weight || 0,
        net_weight: netWeight,
        deal_rate: data.deal_rate,
        total_amount: totalAmount,
        paid_amount: paidAmount,
        balance_amount: balanceAmount,
        payment_status: balanceAmount <= 0.001 ? 'Paid' : (paidAmount > 0 ? 'Partially Paid' : 'Pending'),
      },
      message: 'Purchase saved locally in offline queue. Will sync when back online.',
    };
  },

  async syncOfflineQueue() {
    const queue = this.getOfflineQueue();
    if (queue.length === 0) return { success: true, count: 0 };

    const res = await fetch(`${API_BASE}/sync.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queue }),
    });

    const data = await res.json();
    if (data.success) {
      // Clear queue on success
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
    }
    return data;
  },
};
