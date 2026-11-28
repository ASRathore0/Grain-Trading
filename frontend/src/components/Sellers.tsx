// src/components/Sellers.tsx - Seller Database & Ledger History

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { Seller, Purchase } from '../types';
import { formatCurrency, formatWeight } from '../utils/formatters';
import {
  Users,
  Search,
  Plus,
  Phone,
  ArrowRight,
  MessageSquare,
  Wheat,
  X,
  UserCheck,
} from 'lucide-react';

export const Sellers: React.FC = () => {
  const { t, viewReceipt, showToast } = useApp();

  const [sellers, setSellers] = useState<Seller[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [balanceOnly, setBalanceOnly] = useState(false);

  // Selected seller details drawer / modal
  const [activeSeller, setActiveSeller] = useState<Seller | null>(null);
  const [sellerPurchases, setSellerPurchases] = useState<Purchase[]>([]);
  const [sellerPayments, setSellerPayments] = useState<any[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Add seller modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newVillage, setNewVillage] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSellers = async () => {
    setLoading(true);
    try {
      const res = await api.getSellers(balanceOnly);
      if (res.success) {
        setSellers(res.sellers || []);
        setSummary(res.summary || null);
      }
    } catch {
      showToast('विक्रेता सूची लोड करने में त्रुटि', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSellers();
  }, [balanceOnly]);

  const openSellerLedger = async (seller: Seller) => {
    setActiveSeller(seller);
    setLoadingDetails(true);
    try {
      const res = await api.getSeller(seller.id);
      if (res.success) {
        setSellerPurchases(res.purchases || []);
        setSellerPayments(res.payments || []);
      }
    } catch {
      showToast('खाता लोड करने में त्रुटि', 'error');
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCreateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('विक्रेता का नाम आवश्यक है', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.createSeller({
        name: newName.trim(),
        mobile: newMobile.trim(),
        village: newVillage.trim(),
        notes: newNotes.trim(),
      });
      if (res.success) {
        showToast('नया विक्रेता सफलतापूर्वक जोड़ा गया!', 'success');
        setShowAddModal(false);
        setNewName('');
        setNewMobile('');
        setNewVillage('');
        setNewNotes('');
        fetchSellers();
      } else {
        showToast(res.error || 'त्रुटि', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'विक्रेता जोड़ने में त्रुटि', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredSellers = sellers.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.mobile && s.mobile.includes(q)) ||
      (s.village && s.village.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4 pb-32">
      {/* Header & Quick Add */}
      <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between">
          <h1 className="text-lg sm:text-xl font-display font-black text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-emerald-800" />
            {t('sellers_title')}
          </h1>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-[#062319] hover:bg-emerald-950 text-emerald-300 rounded-xl text-xs font-display font-bold flex items-center gap-1.5 shadow-md cursor-pointer active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t('add_new_seller')}
          </button>
        </div>

        {/* Search & Outstanding Filter Toggle */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="विक्रेता का नाम, मोबाइल अथवा गांव खोजें..."
              className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700 shadow-2xs"
            />
          </div>

          <button
            onClick={() => setBalanceOnly(!balanceOnly)}
            className={`px-3.5 py-2.5 rounded-2xl text-xs font-display font-bold border transition-all cursor-pointer ${
              balanceOnly
                ? 'bg-amber-100 text-amber-950 border-amber-300 shadow-2xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {balanceOnly ? '✓ केवल बकाया वाले' : 'सभी दिखाएं'}
          </button>
        </div>

        {/* Ledger Balance Summary Strip */}
        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="p-2.5 bg-slate-50 rounded-xl">
              <span className="text-2xs text-slate-500 block font-bold">कुल पंजीकृत किसान</span>
              <span className="font-display font-black text-slate-900 text-sm">{summary.total_sellers}</span>
            </div>
            <div className="p-2.5 bg-slate-50 rounded-xl">
              <span className="text-2xs text-slate-500 block font-bold">कुल खरीदा अनाज</span>
              <span className="font-display font-black text-slate-900 text-sm">
                {(Number(summary.total_weight_kg) / 100).toFixed(2)} Qtl
              </span>
            </div>
            <div className="p-2.5 bg-slate-50 rounded-xl">
              <span className="text-2xs text-slate-500 block font-bold">कुल व्यापार मूल्य</span>
              <span className="font-display font-black text-slate-900 text-sm">{formatCurrency(summary.total_procured_value)}</span>
            </div>
            <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-2xs text-amber-800 block font-bold">कुल बकाया उधारी</span>
              <span className="font-display font-black text-amber-950 text-sm">{formatCurrency(summary.total_outstanding_balance)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Sellers Cards Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-500 text-sm font-bold font-display">
          <div className="w-8 h-8 border-3 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          {t('loading')}
        </div>
      ) : filteredSellers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredSellers.map((seller) => (
            <div
              key={seller.id}
              className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs hover:border-emerald-700/50 transition-all flex flex-col justify-between space-y-3 group"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-base group-hover:text-emerald-950 transition-colors">
                    {seller.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 mt-1 font-medium">
                    {seller.mobile && (
                      <span className="flex items-center gap-1 font-mono font-bold text-slate-700">
                        📞 {seller.mobile}
                      </span>
                    )}
                    {seller.village && (
                      <span className="flex items-center gap-1">
                        📍 {seller.village}
                      </span>
                    )}
                  </div>
                </div>

                {Number(seller.balance_due) > 0 ? (
                  <span className="px-3 py-1 bg-red-50 text-red-800 border border-red-200 rounded-full text-xs font-display font-black shrink-0">
                    बकाया: {formatCurrency(seller.balance_due)}
                  </span>
                ) : (
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-display font-black shrink-0">
                    हिसाब चुकता ✓
                  </span>
                )}
              </div>

              {/* Aggregated Volume & Sales Metrics */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50/90 p-3 rounded-2xl text-center text-2xs border border-slate-200/60">
                <div>
                  <span className="text-slate-400 block font-bold">कुल तौल</span>
                  <span className="font-display font-bold text-slate-800 text-xs">{seller.total_purchases_count} बार</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold">कुल अनाज</span>
                  <span className="font-display font-bold text-teal-950 text-xs">
                    {(Number(seller.total_weight_kg) / 100).toFixed(1)} Qtl
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block font-bold">कुल खरीद</span>
                  <span className="font-display font-bold text-slate-900 text-xs">{formatCurrency(seller.total_amount)}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                <div className="flex items-center gap-2">
                  {seller.mobile && (
                    <>
                      <a
                        href={`tel:${seller.mobile}`}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold flex items-center gap-1 transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" /> कॉल
                      </a>
                      <a
                        href={`https://api.whatsapp.com/send?phone=91${seller.mobile.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl font-bold flex items-center gap-1 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> व्हाट्सएप
                      </a>
                    </>
                  )}
                </div>

                <button
                  onClick={() => openSellerLedger(seller)}
                  className="font-display font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1 cursor-pointer"
                >
                  {t('view_ledger')} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass-card rounded-3xl border border-slate-200 text-slate-400">
          <p className="text-sm font-semibold">कोई विक्रेता नहीं मिला</p>
        </div>
      )}

      {/* SELLER COMPLETE TRANSACTION HISTORY / LEDGER MODAL */}
      {activeSeller && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-5 bg-gradient-to-r from-[#062319] to-emerald-950 text-white flex items-center justify-between">
              <div>
                <h3 className="font-display font-black text-lg">{activeSeller.name} - खाता बही</h3>
                <p className="text-xs text-emerald-300 mt-0.5 font-medium">
                  {activeSeller.mobile ? `📞 ${activeSeller.mobile}` : ''} {activeSeller.village ? `• 📍 ${activeSeller.village}` : ''}
                </p>
              </div>
              <button
                onClick={() => setActiveSeller(null)}
                className="p-2 text-emerald-300 hover:text-white rounded-xl hover:bg-emerald-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between text-xs">
                <div>
                  <span className="text-amber-800 font-bold block">वर्तमान शेष बकाया</span>
                  <span className="text-xl font-display font-black text-amber-950">{formatCurrency(activeSeller.balance_due)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 font-bold block">कुल भुगतान प्राप्त</span>
                  <span className="text-sm font-display font-bold text-emerald-800">{formatCurrency(activeSeller.total_paid)}</span>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 mb-2">
                  खरीद सौदे (Purchase Transactions)
                </h4>
                {loadingDetails ? (
                  <div className="text-center py-6 text-xs text-slate-400">लोड हो रहा है...</div>
                ) : sellerPurchases.length > 0 ? (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                    {sellerPurchases.map((sp) => (
                      <div
                        key={sp.id}
                        onClick={() => {
                          setActiveSeller(null);
                          viewReceipt(sp.id);
                        }}
                        className="p-3.5 hover:bg-emerald-50/40 flex items-center justify-between text-xs cursor-pointer transition-colors"
                      >
                        <div>
                          <div className="font-display font-bold text-slate-900">
                            {sp.receipt_no} • {sp.grain_type}
                          </div>
                          <div className="text-2xs text-slate-500 font-medium">
                            {sp.formatted_date || sp.purchase_date} • {sp.total_packets} बोरी ({Number(sp.net_weight).toFixed(1)} kg)
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-display font-black text-slate-900 text-sm">{formatCurrency(sp.total_amount)}</div>
                          <div className="text-2xs text-emerald-700 font-semibold">
                            भुगतान: {formatCurrency(sp.paid_amount)}
                            {Number(sp.balance_amount) > 0 && (
                              <span className="text-red-700 font-bold ml-1">
                                (बाकी: {formatCurrency(sp.balance_amount)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">कोई सौदा दर्ज नहीं है।</p>
                )}
              </div>

              {sellerPayments.length > 0 && (
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 mb-2">
                    भुगतान किस्तों का विवरण (Payment Receipts)
                  </h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden text-xs">
                    {sellerPayments.map((pay) => (
                      <div key={pay.id} className="p-3 flex items-center justify-between bg-slate-50/50">
                        <div>
                          <span className="font-bold text-slate-800">
                            {pay.formatted_date || pay.payment_date} ({pay.payment_mode})
                          </span>
                          <span className="text-2xs text-slate-500 block">
                            {pay.receipt_no ? `रसीद: ${pay.receipt_no}` : ''} {pay.notes ? `• ${pay.notes}` : ''}
                          </span>
                        </div>
                        <span className="font-display font-bold text-emerald-800">{formatCurrency(pay.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD SELLER MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-1.5">
                <UserCheck className="w-5 h-5 text-emerald-800" />
                {t('add_new_seller')}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateSeller} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  विक्रेता / किसान का नाम *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="उदा. रामेश्वर प्रसाद"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  मोबाइल नंबर (अद्वितीय)
                </label>
                <input
                  type="tel"
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value)}
                  placeholder="10 अंकों का मोबाइल नंबर"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-mono focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  गांव / पता
                </label>
                <input
                  type="text"
                  value={newVillage}
                  onChange={(e) => setNewVillage(e.target.value)}
                  placeholder="उदा. दौलतपुर कलां"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  टिप्पणी
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="उदा. गेहूं व सरसों किसान"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-2xl text-xs focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-[#062319] hover:bg-emerald-950 text-emerald-300 rounded-xl text-xs font-display font-bold cursor-pointer"
                >
                  {isSubmitting ? 'जोड़ रहे हैं...' : 'सुरक्षित करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
