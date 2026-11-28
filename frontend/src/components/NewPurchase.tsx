// src/components/NewPurchase.tsx - Clean, Fast POS Grain Purchase Screen

import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { Seller } from '../types';
import { formatCurrency, formatWeight } from '../utils/formatters';
import confetti from 'canvas-confetti';
import {
  User,
  Phone,
  MapPin,
  Wheat,
  Plus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Scale,
  Check,
  UserCheck,
  Delete,
  Hash,
} from 'lucide-react';

export const NewPurchase: React.FC = () => {
  const { t, language, settings, viewReceipt, showToast } = useApp();

  // Step 1: Seller State
  const [sellerName, setSellerName] = useState('');
  const [sellerMobile, setSellerMobile] = useState('');
  const [sellerVillage, setSellerVillage] = useState('');
  const [sellerNotes, setSellerNotes] = useState('');
  const [selectedSeller, setSelectedSeller] = useState<Seller | null>(null);
  const [sellerSuggestions, setSellerSuggestions] = useState<Seller[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Step 2: Grain & Rate State
  const defaultGrains = settings?.grains_list_array || [
    'Wheat (गेहूं)',
    'Rice (चावल)',
    'Paddy (धान)',
    'Maize (मक्का)',
    'Mustard (सरसों)',
    'Other (अन्य)',
  ];
  const [selectedGrain, setSelectedGrain] = useState(defaultGrains[0]);
  const [customGrain, setCustomGrain] = useState('');
  const [dealRate, setDealRate] = useState<string>('24.75');

  // Step 3: Packets Entry State
  const [currentWeight, setCurrentWeight] = useState<string>('');
  const [packets, setPackets] = useState<number[]>([]);
  const [undoStack, setUndoStack] = useState<number[][]>([]);
  const [editingPacketIndex, setEditingPacketIndex] = useState<number | null>(null);
  const [editingWeight, setEditingWeight] = useState<string>('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showKeypad, setShowKeypad] = useState(false);

  // Step 4: Calculations & Deductions
  const [deductionWeight, setDeductionWeight] = useState<string>('0');
  const [displayUnit, setDisplayUnit] = useState<'kg' | 'quintal'>('kg');

  // Step 5: Payment Management
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Other'>('Cash');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const weightInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    weightInputRef.current?.focus();
  }, []);

  // Autocomplete search across Name, Mobile, or Village
  useEffect(() => {
    const query = sellerName.trim() || sellerMobile.trim();
    if (query.length >= 2 && !selectedSeller) {
      const timer = setTimeout(async () => {
        try {
          const res = await api.searchSellers(query);
          if (res.success && res.sellers) {
            setSellerSuggestions(res.sellers);
            setShowSuggestions(res.sellers.length > 0);
          }
        } catch {
          // ignore
        }
      }, 200);
      return () => clearTimeout(timer);
    } else if (!selectedSeller) {
      setSellerSuggestions([]);
      setShowSuggestions(false);
    }
  }, [sellerName, sellerMobile, selectedSeller]);

  const handleSelectSeller = (seller: Seller) => {
    setSelectedSeller(seller);
    setSellerName(seller.name);
    setSellerMobile(seller.mobile || '');
    setSellerVillage(seller.village || '');
    setShowSuggestions(false);
    showToast(`मौजूदा किसान चुना: ${seller.name}`, 'info');
    weightInputRef.current?.focus();
  };

  const handleClearSeller = () => {
    setSelectedSeller(null);
    setSellerName('');
    setSellerMobile('');
    setSellerVillage('');
    setSellerNotes('');
    setSellerSuggestions([]);
    setShowSuggestions(false);
  };

  const handleAddPacket = (weightToAdd?: number) => {
    const val = weightToAdd !== undefined ? weightToAdd : parseFloat(currentWeight);
    if (isNaN(val) || val <= 0) {
      showToast('कृपया मान्य वजन दर्ज करें', 'error');
      return;
    }

    const rounded = Math.round(val * 1000) / 1000;
    setUndoStack((prev) => [...prev, [...packets]]);
    setPackets((prev) => [...prev, rounded]);
    setCurrentWeight('');

    setTimeout(() => {
      weightInputRef.current?.focus();
    }, 10);
  };

  const handleQuickAdd = (preset: number) => {
    handleAddPacket(preset);
  };

  const handleDeletePacket = (index: number) => {
    setUndoStack((prev) => [...prev, [...packets]]);
    setPackets((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setPackets(previous);
    setUndoStack((prev) => prev.slice(0, prev.length - 1));
  };

  const handleClearAll = () => {
    if (packets.length === 0) return;
    setUndoStack((prev) => [...prev, [...packets]]);
    setPackets([]);
    setShowClearConfirm(false);
  };

  const savePacketEdit = (index: number) => {
    const val = parseFloat(editingWeight);
    if (!isNaN(val) && val > 0) {
      setUndoStack((prev) => [...prev, [...packets]]);
      setPackets((prev) => {
        const next = [...prev];
        next[index] = Math.round(val * 1000) / 1000;
        return next;
      });
    }
    setEditingPacketIndex(null);
  };

  const handleKeypadPress = (key: string) => {
    if (key === 'DEL') {
      setCurrentWeight((prev) => prev.slice(0, -1));
    } else if (key === 'CLEAR') {
      setCurrentWeight('');
    } else if (key === '.') {
      if (!currentWeight.includes('.')) {
        setCurrentWeight((prev) => (prev === '' ? '0.' : prev + '.'));
      }
    } else if (key === 'ENTER') {
      handleAddPacket();
    } else {
      setCurrentWeight((prev) => prev + key);
    }
  };

  // Calculations
  const rateNum = parseFloat(dealRate) || 0;
  const grossWeight = Math.round(packets.reduce((sum, w) => sum + w, 0) * 1000) / 1000;
  const deductionNum = Math.max(0, parseFloat(deductionWeight) || 0);
  const netWeight = Math.max(0, Math.round((grossWeight - deductionNum) * 1000) / 1000);
  const totalAmount = Math.round(netWeight * rateNum * 100) / 100;

  const parsedPaid = parseFloat(paidAmount);
  const currentPaid = isNaN(parsedPaid) ? 0 : Math.max(0, parsedPaid);
  const remainingBalance = Math.max(0, Math.round((totalAmount - currentPaid) * 100) / 100);

  let paymentStatus: 'Paid' | 'Partially Paid' | 'Pending' = 'Pending';
  if (remainingBalance <= 0.001 && totalAmount > 0) {
    paymentStatus = 'Paid';
  } else if (currentPaid > 0) {
    paymentStatus = 'Partially Paid';
  }

  const handleCompletePurchase = async () => {
    if (!sellerName.trim()) {
      showToast(t('seller_name_label') + ' आवश्यक है', 'error');
      return;
    }
    if (rateNum <= 0) {
      showToast(t('deal_rate_label') + ' आवश्यक है', 'error');
      return;
    }
    if (packets.length === 0) {
      showToast(t('step_packets') + ' - कम से कम एक बोरी दर्ज करें', 'error');
      weightInputRef.current?.focus();
      return;
    }

    const grainFinal = selectedGrain === 'Other (अन्य)' ? customGrain || 'Other Grain' : selectedGrain;

    setIsSubmitting(true);
    try {
      const res = await api.createPurchase({
        seller_name: sellerName.trim(),
        seller_mobile: sellerMobile.trim(),
        seller_village: sellerVillage.trim(),
        grain_type: grainFinal,
        deal_rate: rateNum,
        packets: packets,
        deduction_weight: deductionNum,
        paid_amount: currentPaid,
        payment_mode: paymentMode,
        notes: sellerNotes.trim(),
      });

      if (res.success) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#047857', '#10b981', '#f59e0b'],
        });

        showToast(res.message || 'खरीद सौदा सफलतापूर्वक दर्ज किया गया!', 'success');
        viewReceipt(res.purchase_id || res.receipt_no);
      }
    } catch (err: any) {
      showToast(err.message || 'Error creating purchase', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-28">
      {/* Top Bar Banner */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs flex items-center justify-between">
        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wheat className="w-5 h-5 text-emerald-700" />
            {t('new_purchase_title')}
          </h1>
          <p className="text-2xs text-slate-500 font-medium mt-0.5">
            {settings?.business_name} • तौल एवं स्वचालित गणना
          </p>
        </div>

        <button
          onClick={() => setDisplayUnit(displayUnit === 'kg' ? 'quintal' : 'kg')}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition-colors cursor-pointer"
        >
          {displayUnit === 'kg' ? 'इकाई: KG' : 'इकाई: कुंतल'}
        </button>
      </div>

      {/* STEP 1: Seller Details Card */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-bold">
              1
            </span>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">
              {t('step_seller')}
            </h2>
          </div>

          {selectedSeller && (
            <span className="inline-flex items-center gap-1 text-2xs bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-bold border border-emerald-200">
              <Check className="w-3 h-3" />
              {t('existing_seller_found')} (बकाया: {formatCurrency(selectedSeller.balance_due)})
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 relative">
          {/* Seller Name with Autocomplete */}
          <div className="relative">
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('seller_name_label')}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={sellerName}
                onChange={(e) => {
                  setSellerName(e.target.value);
                  setSelectedSeller(null);
                }}
                placeholder={t('seller_name_placeholder')}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs sm:text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>

            {/* Suggestions Dropdown */}
            {showSuggestions && sellerSuggestions.length > 0 && (
              <div className="absolute z-30 left-0 right-0 mt-1 bg-white rounded-xl shadow-lg border border-slate-200 max-h-52 overflow-y-auto divide-y divide-slate-100">
                {sellerSuggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSeller(s)}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="font-bold text-slate-900 text-xs">{s.name}</div>
                    <div className="text-2xs text-slate-500 flex items-center justify-between mt-0.5">
                      <span>{s.mobile ? `📞 ${s.mobile}` : ''} {s.village ? `📍 ${s.village}` : ''}</span>
                      {Number(s.balance_due) > 0 && (
                        <span className="text-amber-700 font-bold">
                          बकाया: {formatCurrency(s.balance_due)}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Seller Mobile */}
          <div>
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('seller_mobile_label')}
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="tel"
                value={sellerMobile}
                onChange={(e) => {
                  setSellerMobile(e.target.value);
                  setSelectedSeller(null);
                }}
                placeholder={t('seller_mobile_placeholder')}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs sm:text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {/* Seller Village */}
          <div>
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('seller_village_label')}
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={sellerVillage}
                onChange={(e) => setSellerVillage(e.target.value)}
                placeholder={t('seller_village_placeholder')}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs sm:text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        {/* Quick match suggestion chips when typing seller name or mobile */}
        {!selectedSeller && sellerSuggestions.length > 0 && (
          <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-xl space-y-2 animate-in fade-in duration-150">
            <div className="text-2xs font-bold text-slate-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>पहले से मौजूद किसान मिले ({sellerSuggestions.length}):</span>
              </span>
              <span className="text-3xs text-slate-500">क्लिक करके सीधे ऑटो-फिल करें</span>
            </div>
            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pt-0.5">
              {sellerSuggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectSeller(s)}
                  className="px-3 py-2 bg-white hover:bg-emerald-50 hover:border-emerald-300 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 flex items-center gap-2.5 transition-all cursor-pointer shadow-2xs text-left group"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-2xs shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    {s.name.slice(0, 1)}
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 group-hover:text-emerald-800 leading-tight">
                      {s.name}
                    </div>
                    <div className="text-3xs text-slate-500 mt-0.5">
                      {s.mobile ? `📞 ${s.mobile}` : ''} {s.village ? `• 📍 ${s.village}` : ''}
                    </div>
                  </div>
                  <div className="ml-1 pl-2 border-l border-slate-100">
                    {Number(s.balance_due) > 0 ? (
                      <span className="text-3xs text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">
                        बकाया: {formatCurrency(s.balance_due)}
                      </span>
                    ) : (
                      <span className="text-3xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">
                        खाता चुकता
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Selected Existing Seller Profile Card */}
        {selectedSeller && (
          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900 text-sm sm:text-base">{selectedSeller.name}</span>
                  <span className="bg-emerald-100 text-emerald-800 text-3xs font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                    सत्यापित किसान
                  </span>
                </div>
                <div className="text-xs text-slate-600 font-medium">
                  {selectedSeller.mobile ? `📞 ${selectedSeller.mobile}` : ''}
                  {selectedSeller.village ? ` • 📍 ${selectedSeller.village}` : ''}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 text-2xs text-slate-500 pt-1">
                  <span>कुल खरीद: <strong className="text-slate-700 font-semibold">{selectedSeller.total_purchases_count || 0} बार</strong></span>
                  <span>•</span>
                  <span>कुल तौल: <strong className="text-slate-700 font-semibold">{Number(selectedSeller.total_weight_kg || 0).toFixed(1)} kg</strong></span>
                  <span>•</span>
                  <span>
                    बकाया उधारी:{' '}
                    <strong
                      className={`font-bold ${
                        Number(selectedSeller.balance_due) > 0 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(selectedSeller.balance_due || 0)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClearSeller}
              className="self-end sm:self-auto px-3.5 py-1.5 bg-white hover:bg-slate-50 active:scale-95 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
            >
              बदलें / नया किसान
            </button>
          </div>
        )}
      </div>

      {/* STEP 2: Grain Details & Deal Rate */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-bold">
              2
            </span>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">
              {t('step_grain')}
            </h2>
          </div>

          <span className="text-2xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            {t('rate_quintal_hint')}{(rateNum * 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} / Qtl
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Grain Type Select */}
          <div>
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('grain_type_label')}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {defaultGrains.map((grain) => (
                <button
                  key={grain}
                  type="button"
                  onClick={() => setSelectedGrain(grain)}
                  className={`py-2 px-2 rounded-lg text-xs font-bold border text-center transition-all cursor-pointer ${
                    selectedGrain === grain
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {grain}
                </button>
              ))}
            </div>
            {selectedGrain === 'Other (अन्य)' && (
              <input
                type="text"
                value={customGrain}
                onChange={(e) => setCustomGrain(e.target.value)}
                placeholder="अनाज का नाम लिखें"
                className="mt-2 w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
              />
            )}
          </div>

          {/* Deal Rate */}
          <div>
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('deal_rate_label')}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-500 font-bold text-base">₹</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={dealRate}
                onChange={(e) => setDealRate(e.target.value)}
                placeholder={t('deal_rate_placeholder')}
                className="w-full pl-8 pr-14 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-base font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <span className="absolute right-3 top-2.5 text-2xs font-bold text-slate-500">
                / किग्रा
              </span>
            </div>
            <div className="flex gap-1.5 mt-2">
              {[22.5, 24.75, 25.0, 52.0, 55.5].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDealRate(preset.toFixed(2))}
                  className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-2xs font-bold transition-colors cursor-pointer"
                >
                  ₹{preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* STEP 3: PACKET WEIGHT ENTRY */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-bold">
              3
            </span>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">
              {t('step_packets')}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowKeypad(!showKeypad)}
              className="text-2xs font-bold px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Hash className="w-3 h-3 text-slate-500" />
              {showKeypad ? 'कीपैड बंद' : 'नंबर पैड'}
            </button>
            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className="text-2xs font-bold px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {t('undo')}
              </button>
            )}
            {packets.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="text-2xs font-bold px-2 py-1 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                {t('clear_all_packets')}
              </button>
            )}
          </div>
        </div>

        {/* Rapid Packet Weight Input */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Scale className="w-5 h-5 text-slate-400 absolute left-3 top-3" />
              <input
                ref={weightInputRef}
                type="number"
                step="0.001"
                min="0"
                value={currentWeight}
                onChange={(e) => setCurrentWeight(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPacket();
                  }
                }}
                placeholder="उदा. 56.500"
                className="w-full pl-10 pr-14 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono text-lg font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 shadow-2xs"
              />
              <span className="absolute right-3 top-3.5 text-2xs font-bold text-slate-400">
                KG
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleAddPacket()}
              className="py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white font-bold text-xs sm:text-sm rounded-lg shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              {t('add_packet_btn')}
            </button>
          </div>

          {/* Quick presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-2xs">
            <span className="text-slate-500 font-bold shrink-0">{t('quick_add_weights')}</span>
            {[50.0, 55.0, 56.5, 58.5, 60.0, 61.5, 62.5, 65.0].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleQuickAdd(preset)}
                className="px-2 py-0.5 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded border border-slate-200 transition-colors shrink-0 cursor-pointer"
              >
                +{preset.toFixed(1)} kg
              </button>
            ))}
          </div>
        </div>

        {/* Numeric Keypad */}
        {showKeypad && (
          <div className="bg-slate-100 rounded-xl p-3 border border-slate-200 max-w-xs mx-auto">
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'DEL'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKeypadPress(k)}
                  className={`h-10 rounded-lg text-base font-bold shadow-2xs transition-colors flex items-center justify-center cursor-pointer ${
                    k === 'DEL' ? 'bg-red-100 text-red-700' : 'bg-white text-slate-800'
                  }`}
                >
                  {k === 'DEL' ? <Delete className="w-4 h-4" /> : k}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleKeypadPress('ENTER')}
              className="mt-2 w-full h-10 bg-emerald-700 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-1 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> बोरी जोड़ें
            </button>
          </div>
        )}

        {/* Live Weight Metric Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-900 text-white rounded-xl p-3">
          <div>
            <div className="text-3xs text-slate-400 uppercase font-bold">{t('packets_count')}</div>
            <div className="text-base font-bold text-white mt-0.5">{packets.length} बोरी</div>
          </div>
          <div>
            <div className="text-3xs text-slate-400 uppercase font-bold">{t('gross_weight_label')}</div>
            <div className="text-base font-mono font-bold text-emerald-400 mt-0.5">
              {formatWeight(grossWeight, displayUnit)}
            </div>
          </div>
          <div>
            <div className="text-3xs text-slate-400 uppercase font-bold">{t('net_weight_label')}</div>
            <div className="text-base font-mono font-bold text-emerald-400 mt-0.5">
              {formatWeight(netWeight, displayUnit)}
            </div>
          </div>
          <div>
            <div className="text-3xs text-amber-400 uppercase font-bold">{t('total_purchase_value')}</div>
            <div className="text-base font-bold text-amber-300 mt-0.5">
              {formatCurrency(totalAmount)}
            </div>
          </div>
        </div>

        {/* Scrollable Packets Table */}
        {packets.length > 0 ? (
          <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 sticky top-0 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 w-12 text-center">{t('sno')}</th>
                  <th className="py-2 px-3">{t('packet_weight')}</th>
                  <th className="py-2 px-3 text-right">{t('packet_amount')}</th>
                  <th className="py-2 px-3 w-12 text-center">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {packets.map((pkt, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-1.5 px-3 text-center text-slate-500 font-bold">{idx + 1}</td>
                    <td className="py-1.5 px-3">
                      {editingPacketIndex === idx ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="0.001"
                            value={editingWeight}
                            onChange={(e) => setEditingWeight(e.target.value)}
                            className="w-20 px-1.5 py-0.5 bg-white border border-emerald-600 rounded text-xs font-mono font-bold"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => savePacketEdit(idx)}
                            className="p-1 text-emerald-700 hover:bg-emerald-100 rounded"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span
                          onClick={() => {
                            setEditingPacketIndex(idx);
                            setEditingWeight(String(pkt));
                          }}
                          className="font-mono font-bold text-slate-900 cursor-pointer hover:text-emerald-700 underline decoration-dotted"
                          title="वजन बदलें"
                        >
                          {pkt.toFixed(3)} kg
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 text-right font-bold text-slate-800">
                      {formatCurrency(pkt * rateNum)}
                    </td>
                    <td className="py-1.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeletePacket(idx)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                        title={t('delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-6 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
            अभी तक कोई बोरी दर्ज नहीं हुई है।
          </div>
        )}
      </div>

      {/* STEP 4: Deductions */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-bold">
            4
          </span>
          <h2 className="text-xs sm:text-sm font-bold text-slate-900">
            {t('step_calc')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
          <div>
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('deduction_label')}
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                min="0"
                value={deductionWeight}
                onChange={(e) => setDeductionWeight(e.target.value)}
                placeholder="0.000"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs font-mono font-bold focus:bg-white"
              />
              <span className="absolute right-3 top-2 text-2xs text-slate-400 font-bold">kg</span>
            </div>
            <p className="text-3xs text-slate-400 mt-0.5">{t('deduction_hint')}</p>
          </div>

          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
            <div className="text-2xs text-slate-500 font-bold">शुद्ध वजन (Net Weight)</div>
            <div className="text-sm font-mono font-bold text-slate-900 mt-0.5">
              {grossWeight.toFixed(3)} - {deductionNum.toFixed(3)} ={' '}
              <span className="text-emerald-800 font-black">{netWeight.toFixed(3)} kg</span>
            </div>
            <div className="text-3xs text-slate-500">({(netWeight / 100).toFixed(2)} कुंतल)</div>
          </div>

          <div className="bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
            <div className="text-2xs text-emerald-800 font-bold">{t('total_purchase_value')}</div>
            <div className="text-lg font-bold text-emerald-900 mt-0.5">
              {formatCurrency(totalAmount)}
            </div>
            <div className="text-3xs text-emerald-700">({netWeight.toFixed(3)} kg × ₹{dealRate})</div>
          </div>
        </div>
      </div>

      {/* STEP 5: Payment */}
      <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-bold">
              5
            </span>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900">
              {t('step_payment')}
            </h2>
          </div>

          <span
            className={`px-2.5 py-0.5 rounded-full text-2xs font-bold border ${
              paymentStatus === 'Paid'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : paymentStatus === 'Partially Paid'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {paymentStatus === 'Paid'
              ? t('status_paid')
              : paymentStatus === 'Partially Paid'
              ? t('status_partially_paid')
              : t('status_pending')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('amount_paid_now')}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2 text-slate-400 font-bold">₹</span>
              <input
                type="number"
                step="1"
                min="0"
                max={totalAmount}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-base font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex gap-1.5 mt-1.5">
              <button
                type="button"
                onClick={() => setPaidAmount(totalAmount.toFixed(2))}
                className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded text-2xs font-bold cursor-pointer"
              >
                {t('full_payment_btn')}
              </button>
              <button
                type="button"
                onClick={() => setPaidAmount(Math.round(totalAmount / 2).toFixed(2))}
                className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-2xs font-bold cursor-pointer"
              >
                {t('half_payment_btn')}
              </button>
              <button
                type="button"
                onClick={() => setPaidAmount('0')}
                className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-2xs font-bold cursor-pointer"
              >
                {t('no_payment_btn')}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-2xs font-bold text-slate-700 mb-1">
              {t('payment_mode_label')}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['Cash', 'UPI', 'Bank Transfer', 'Other'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentMode(mode)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-bold border text-center transition-colors cursor-pointer ${
                    paymentMode === mode
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode === 'Cash'
                    ? t('mode_cash')
                    : mode === 'UPI'
                    ? t('mode_upi')
                    : mode === 'Bank Transfer'
                    ? t('mode_bank')
                    : t('mode_other')}
                </button>
              ))}
            </div>

            <div className="mt-2.5 p-2 bg-slate-100 rounded-lg flex items-center justify-between text-xs">
              <span className="text-slate-600 font-bold">{t('remaining_balance_label')}:</span>
              <span
                className={`font-bold ${
                  remainingBalance > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(remainingBalance)}
              </span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-2xs font-bold text-slate-700 mb-1">
            {t('notes_label')}
          </label>
          <input
            type="text"
            value={sellerNotes}
            onChange={(e) => setSellerNotes(e.target.value)}
            placeholder={t('notes_placeholder')}
            className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
      </div>

      {/* STEP 6: Final Action Button */}
      <div className="pt-2">
        <button
          type="button"
          disabled={isSubmitting || packets.length === 0}
          onClick={handleCompletePurchase}
          className="w-full py-3.5 px-6 bg-emerald-700 hover:bg-emerald-800 active:scale-98 text-white font-bold text-sm sm:text-base rounded-xl shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              {t('processing')}
            </>
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" />
              {t('complete_purchase_btn')}
            </>
          )}
        </button>
      </div>

      {/* Clear All Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl p-5 max-w-sm w-full shadow-xl space-y-3">
            <div className="flex items-center gap-2 text-red-600">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">बोरियों की सूची साफ़ करें?</h3>
            </div>
            <p className="text-xs text-slate-600">
              {t('clear_all_confirm')}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold"
              >
                {t('clear_all_packets')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
