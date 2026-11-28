// src/components/Records.tsx - Complete Purchase Records & History

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { Purchase } from '../types';
import { formatCurrency, formatWeight, formatDate } from '../utils/formatters';
import {
  Search,
  Filter,
  Eye,
  Trash2,
  Calendar,
  Wheat,
  FileText,
  RotateCcw,
  AlertCircle,
  ReceiptText,
} from 'lucide-react';

export const Records: React.FC = () => {
  const { t, viewReceipt, showToast } = useApp();

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [grainType, setGrainType] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');

  const [loading, setLoading] = useState(true);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [summary, setSummary] = useState<any>(null);

  // Deletion safeguard modal
  const [deletingPurchase, setDeletingPurchase] = useState<Purchase | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchPurchases = async () => {
    setLoading(true);
    try {
      const res = await api.getPurchases({
        search,
        date_from: dateFrom,
        date_to: dateTo,
        grain_type: grainType,
        payment_status: paymentStatus,
      });
      if (res.success) {
        setPurchases(res.purchases || []);
        setSummary(res.summary || null);
      }
    } catch {
      showToast('रिकॉर्ड्स लोड करने में त्रुटि', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPurchases();
    }, 200);
    return () => clearTimeout(timer);
  }, [search, dateFrom, dateTo, grainType, paymentStatus]);

  const confirmDelete = async () => {
    if (!deletingPurchase) return;
    setIsDeleting(true);
    try {
      const res = await api.deletePurchase(deletingPurchase.id);
      if (res.success) {
        showToast('खरीद सौदा सफलतापूर्वक हटाया गया', 'success');
        setDeletingPurchase(null);
        fetchPurchases();
      }
    } catch (err: any) {
      showToast(err.message || 'हटाने में त्रुटि', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4 pb-32">
      {/* Title & Filter Header */}
      <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h1 className="text-lg sm:text-xl font-display font-black text-slate-900 flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-emerald-800" />
            {t('records_title')}
          </h1>
          <span className="text-xs text-slate-500 font-bold bg-slate-100 px-3 py-1 rounded-full">
            कुल सौदे: {purchases.length}
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search_records_placeholder')}
            className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-slate-900 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 shadow-2xs"
          />
        </div>

        {/* Filter Controls Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <label className="block text-2xs font-bold text-slate-500 mb-1">
              {t('filter_by_grain')}
            </label>
            <select
              value={grainType}
              onChange={(e) => setGrainType(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
            >
              <option value="all">{t('all_grains')}</option>
              <option value="Wheat (गेहूं)">गेहूं (Wheat)</option>
              <option value="Rice (चावल)">चावल (Rice)</option>
              <option value="Paddy (धान)">धान (Paddy)</option>
              <option value="Maize (मक्का)">मक्का (Maize)</option>
              <option value="Mustard (सरसों)">सरसों (Mustard)</option>
            </select>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-500 mb-1">
              {t('filter_by_status')}
            </label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
            >
              <option value="all">{t('all_statuses')}</option>
              <option value="Paid">{t('status_paid')}</option>
              <option value="Partially Paid">{t('status_partially_paid')}</option>
              <option value="Pending">{t('status_pending')}</option>
            </select>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-500 mb-1">प्रारंभ तारीख</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-bold"
            />
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-500 mb-1">अंतिम तारीख</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-bold"
            />
          </div>
        </div>

        {/* Summary Metric Strip */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="p-2.5 bg-slate-50 rounded-xl">
              <span className="text-2xs text-slate-500 block font-bold">कुल वजन</span>
              <span className="font-display font-black text-slate-900 text-sm">
                {(Number(summary.total_net_weight) / 100).toFixed(2)} Qtl
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 rounded-xl">
              <span className="text-2xs text-slate-500 block font-bold">कुल खरीद मूल्य</span>
              <span className="font-display font-black text-slate-900 text-sm">{formatCurrency(summary.total_purchase_amount)}</span>
            </div>
            <div className="p-2.5 bg-emerald-50 rounded-xl">
              <span className="text-2xs text-emerald-800 block font-bold">कुल चुकता</span>
              <span className="font-display font-black text-emerald-900 text-sm">{formatCurrency(summary.total_paid_amount)}</span>
            </div>
            <div className="p-2.5 bg-red-50 rounded-xl">
              <span className="text-2xs text-red-800 block font-bold">कुल बकाया</span>
              <span className="font-display font-black text-red-700 text-sm">{formatCurrency(summary.total_balance_amount)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Purchases List Cards */}
      {loading ? (
        <div className="text-center py-12 text-slate-500 text-sm font-bold font-display">
          <div className="w-8 h-8 border-3 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          {t('loading')}
        </div>
      ) : purchases.length > 0 ? (
        <div className="space-y-3">
          {purchases.map((p) => (
            <div
              key={p.id}
              className="glass-card rounded-3xl p-4.5 border border-slate-200/90 shadow-xs hover:border-emerald-700/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
            >
              <div
                onClick={() => viewReceipt(p.id)}
                className="space-y-1.5 flex-1 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-slate-900 text-base group-hover:text-emerald-900 transition-colors">
                    {p.seller_name}
                  </span>
                  <span
                    className={`text-2xs font-extrabold px-2.5 py-0.5 rounded-full border ${
                      p.payment_status === 'Paid'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : p.payment_status === 'Partially Paid'
                        ? 'bg-amber-50 text-amber-900 border-amber-200'
                        : 'bg-red-50 text-red-800 border-red-200'
                    }`}
                  >
                    {p.payment_status === 'Paid'
                      ? t('status_paid')
                      : p.payment_status === 'Partially Paid'
                      ? t('status_partially_paid')
                      : t('status_pending')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500 font-medium">
                  <span className="font-mono text-emerald-900 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    {p.receipt_no}
                  </span>
                  <span>•</span>
                  <span>{formatDate(p.purchase_date)}</span>
                  <span>•</span>
                  <span className="font-semibold text-slate-700">{p.grain_type}</span>
                  <span>•</span>
                  <span>{p.total_packets} बोरी ({Number(p.net_weight).toFixed(1)} kg)</span>
                </div>

                {p.seller_village && (
                  <div className="text-2xs text-slate-400">
                    📍 {p.seller_village} {p.seller_mobile ? `• 📞 ${p.seller_mobile}` : ''}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-0 pt-2 sm:pt-0 border-slate-100">
                <div className="text-left sm:text-right">
                  <div className="text-base sm:text-lg font-display font-black text-slate-900">
                    {formatCurrency(p.total_amount)}
                  </div>
                  <div className="text-2xs text-slate-500 font-medium">
                    भुगतान: {formatCurrency(p.paid_amount)} ({p.payment_mode})
                    {Number(p.balance_amount) > 0 && (
                      <span className="text-red-700 font-bold block sm:inline sm:ml-1 bg-red-50 px-1 py-0.5 rounded">
                        शेष: {formatCurrency(p.balance_amount)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => viewReceipt(p.id)}
                    className="p-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl transition-colors cursor-pointer"
                    title={t('view')}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeletingPurchase(p)}
                    className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                    title={t('delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass-card rounded-3xl border border-slate-200 text-slate-400">
          <p className="text-sm font-semibold">{t('no_records_found')}</p>
        </div>
      )}

      {/* Delete Safeguard Modal */}
      {deletingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center gap-3 text-red-600">
              <AlertCircle className="w-6 h-6" />
              <h3 className="text-base font-display font-bold text-slate-900">खरीद रिकॉर्ड हटाएं?</h3>
            </div>
            <p className="text-xs text-slate-600">
              रसीद <span className="font-bold">{deletingPurchase.receipt_no}</span> ({deletingPurchase.seller_name}) को हटाने से विक्रेता का बकाया हिसाब स्वतः पुनः समायोजित हो जाएगा।
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingPurchase(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {isDeleting ? 'हटा रहे हैं...' : 'हटाएं (Delete)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
