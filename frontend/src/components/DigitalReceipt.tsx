// src/components/DigitalReceipt.tsx - Authentic Premium Digital Mandi Receipt

import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { Purchase, PurchasePacket, PaymentRecord, BusinessSettings } from '../types';
import { formatCurrency, formatWeight, formatDate } from '../utils/formatters';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import {
  Printer,
  Download,
  Share2,
  DollarSign,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  FileText,
  Wheat,
  PlusCircle,
  QrCode,
  ShieldCheck,
  Check,
} from 'lucide-react';

interface DigitalReceiptProps {
  receiptId?: number | string | null;
  onBack?: () => void;
}

export const DigitalReceipt: React.FC<DigitalReceiptProps> = ({ receiptId, onBack }) => {
  const { activeReceiptId, setActiveTab, t, showToast } = useApp();
  const idToLoad = receiptId || activeReceiptId;

  const [loading, setLoading] = useState(true);
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [packets, setPackets] = useState<PurchasePacket[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [bizSettings, setBizSettings] = useState<BusinessSettings | null>(null);

  // Additional Payment Modal state
  const [showPayModal, setShowPayModal] = useState(false);
  const [additionalAmount, setAdditionalAmount] = useState('');
  const [additionalMode, setAdditionalMode] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Other'>('Cash');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  const receiptRef = useRef<HTMLDivElement>(null);

  const loadReceiptData = async () => {
    if (!idToLoad) return;
    setLoading(true);
    try {
      const res = await api.getPurchase(idToLoad);
      if (res.success) {
        setPurchase(res.purchase);
        setPackets(res.packets || []);
        setPayments(res.payments || []);
        if (res.settings) {
          setBizSettings(res.settings);
        }
      }
    } catch {
      showToast('रसीद लोड करने में असमर्थ', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceiptData();
  }, [idToLoad]);

  const handleDownloadPdf = async () => {
    if (!receiptRef.current || !purchase) return;
    try {
      showToast('PDF रसीद तैयार हो रही है...', 'info');
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Receipt_${purchase.receipt_no}_${purchase.seller_name.replace(/\s+/g, '_')}.pdf`);
      showToast('PDF डाउनलोड सफल!', 'success');
    } catch {
      showToast('PDF निर्माण में त्रुटि', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = async () => {
    if (!purchase) return;

    const message = [
      `🌾 *${bizSettings?.business_name || 'सुजीत तेल मिल'}* 🌾`,
      `📄 *खरीद रसीद सं.*: ${purchase.receipt_no}`,
      `📅 *दिनांक*: ${formatDate(purchase.purchase_date)}`,
      `👤 *किसान/विक्रेता*: ${purchase.seller_name}`,
      `📍 *गांव*: ${purchase.seller_village || 'लागू नहीं'}`,
      `📦 *अनाज*: ${purchase.grain_type}`,
      `💰 *तय दर*: ₹${purchase.deal_rate}/kg`,
      `⚖️ *कुल बोरी संख्या*: ${purchase.total_packets}`,
      `⚖️ *सकल वजन*: ${Number(purchase.gross_weight).toFixed(3)} kg`,
      `✂️ *कटौती*: ${Number(purchase.deduction_weight).toFixed(3)} kg`,
      `✅ *शुद्ध देय वजन*: ${Number(purchase.net_weight).toFixed(3)} kg (${(Number(purchase.net_weight) / 100).toFixed(2)} कुंतल)`,
      `💵 *कुल देय राशि*: ₹${Number(purchase.total_amount).toLocaleString('en-IN')}`,
      `💳 *प्राप्त भुगतान*: ₹${Number(purchase.paid_amount).toLocaleString('en-IN')} (${purchase.payment_mode})`,
      `🔴 *शेष बकाया*: ₹${Number(purchase.balance_amount).toLocaleString('en-IN')}`,
      `📊 *स्थिति*: ${purchase.payment_status === 'Paid' ? 'पूर्ण भुगतान (Paid) ✅' : purchase.payment_status === 'Partially Paid' ? 'आंशिक भुगतान ⚠️' : 'बाकी देय ⏳'}`,
      `\nधन्यवाद! 🙏 - ${bizSettings?.proprietor_name || 'सुजीत कुमार'} (${bizSettings?.mobile_primary || ''})`,
    ].join('\n');

    if (navigator.share && receiptRef.current) {
      try {
        const canvas = await html2canvas(receiptRef.current, { scale: 1.5, useCORS: true });
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob && navigator.canShare && navigator.canShare({ files: [new File([blob], 'receipt.png', { type: 'image/png' })] })) {
          const file = new File([blob], `${purchase.receipt_no}.png`, { type: 'image/png' });
          await navigator.share({
            title: `Grain Purchase Receipt - ${purchase.receipt_no}`,
            text: message,
            files: [file],
          });
          showToast('व्हाट्सएप पर सफलतापूर्वक साझा किया गया', 'success');
          return;
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          // Fall through
        } else {
          return;
        }
      }
    }

    const cleanPhone = purchase.seller_mobile.replace(/\D/g, '');
    const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const whatsappUrl = phoneParam
      ? `https://api.whatsapp.com/send?phone=${phoneParam}&text=${encodeURIComponent(message)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

    window.open(whatsappUrl, '_blank');
  };

  const handleSaveAdditionalPayment = async () => {
    if (!purchase) return;
    const amt = parseFloat(additionalAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('कृपया मान्य राशि दर्ज करें', 'error');
      return;
    }
    if (amt > Number(purchase.balance_amount)) {
      showToast('राशि बकाया राशि से अधिक नहीं हो सकती', 'error');
      return;
    }

    setIsSubmittingPay(true);
    try {
      const res = await api.recordPayment(purchase.id, amt, additionalMode, additionalNotes);
      if (res.success) {
        showToast(res.message || 'भुगतान सफलतापूर्वक दर्ज किया गया!', 'success');
        setShowPayModal(false);
        setAdditionalAmount('');
        setAdditionalNotes('');
        await loadReceiptData();
      }
    } catch (err: any) {
      showToast(err.message || 'भुगतान दर्ज करने में त्रुटि', 'error');
    } finally {
      setIsSubmittingPay(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500">
        <div className="w-10 h-10 border-4 border-emerald-800 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm font-bold font-display">{t('loading')}</p>
      </div>
    );
  }

  if (!purchase) {
    return (
      <div className="text-center py-16 bg-white rounded-3xl p-6 border border-slate-200 max-w-md mx-auto">
        <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-2" />
        <h3 className="text-base font-display font-bold text-slate-800">रसीद नहीं मिली</h3>
        <p className="text-xs text-slate-500 mt-1">यह सौदा मौजूद नहीं है या हटा दिया गया है।</p>
        <button
          onClick={() => (onBack ? onBack() : setActiveTab('records'))}
          className="mt-4 px-4 py-2 bg-[#062319] text-white rounded-xl text-xs font-bold"
        >
          {t('back')}
        </button>
      </div>
    );
  }

  const netNum = Number(purchase.net_weight);
  const quintals = (netNum / 100).toFixed(2);
  const balanceNum = Number(purchase.balance_amount);

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-32">
      {/* Top Action Bar (No-Print) */}
      <div className="no-print glass-panel p-3 sm:p-4 rounded-3xl shadow-sm border border-slate-200/90 flex flex-wrap items-center justify-between gap-2.5">
        <button
          onClick={() => (onBack ? onBack() : setActiveTab('home'))}
          className="flex items-center gap-1.5 px-3.5 py-2 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('back')}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {balanceNum > 0 && (
            <button
              onClick={() => {
                setAdditionalAmount(String(balanceNum));
                setShowPayModal(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
            >
              <PlusCircle className="w-4 h-4 text-amber-700" />
              {t('record_additional_payment')}
            </button>
          )}

          <button
            onClick={handleShareWhatsApp}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-display font-bold shadow-sm transition-all cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            {t('share_whatsapp')}
          </button>

          <button
            onClick={handleDownloadPdf}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-display font-bold shadow-sm transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {t('download_pdf')}
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {t('print_receipt')}
          </button>
        </div>
      </div>

      {/* THE EMBOSSED COMMERCIAL GRAIN TRADE RECEIPT */}
      <div
        id="printable-receipt"
        ref={receiptRef}
        className="bg-white rounded-3xl shadow-xl border-2 border-slate-300/80 p-6 sm:p-9 text-slate-900 font-sans relative overflow-hidden"
      >
        {/* Religious Inscription & Receipt Header */}
        <div className="text-center border-b-2 border-emerald-950/80 pb-4 mb-4">
          <div className="text-2xs font-bold text-emerald-800 tracking-widest uppercase mb-1">
            ।। श्री गणेशाय नमः ।।
          </div>

          <div className="flex items-center justify-center gap-2.5 mb-1">
            <Wheat className="w-7 h-7 text-emerald-800" />
            <h1 className="text-2xl sm:text-3xl font-display font-black text-emerald-950 tracking-tight">
              {bizSettings?.business_name || 'सुजीत तेल मिल'}
            </h1>
            <Wheat className="w-7 h-7 text-emerald-800 transform scale-x-[-1]" />
          </div>

          <p className="text-xs sm:text-sm font-bold text-slate-700">
            अनाज खरीद-फरोख्त, तेल निष्कासन एवं कृषि मंडी व्यापारी
          </p>

          <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center justify-center gap-x-3">
            <span>📍 {bizSettings?.address || 'स्टेशन रोड, हाथरस'}</span>
            <span>•</span>
            <span className="font-semibold">
              📞 {bizSettings?.mobile_primary} {bizSettings?.mobile_secondary ? `, ${bizSettings.mobile_secondary}` : ''}
            </span>
          </div>

          {bizSettings?.gstin && (
            <div className="text-2xs sm:text-xs text-slate-500 font-mono mt-1 font-semibold">
              GSTIN: <span className="font-bold text-slate-800">{bizSettings.gstin}</span>
            </div>
          )}
        </div>

        {/* Receipt Meta & Farmer Details Card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5 p-4 bg-slate-50/90 rounded-2xl border border-slate-200 text-xs sm:text-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-bold">{t('receipt_no')}:</span>
              <span className="font-mono font-black text-emerald-950 text-sm bg-emerald-100/60 px-2 py-0.5 rounded-md border border-emerald-200">
                {purchase.receipt_no}
              </span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">{t('date')}:</span>{' '}
              <span className="font-bold text-slate-800">{formatDate(purchase.purchase_date)}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">अनाज प्रकार:</span>{' '}
              <span className="font-display font-bold text-emerald-950">{purchase.grain_type}</span>
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-slate-200 sm:pl-4">
            <div>
              <span className="text-slate-500 font-semibold">{t('seller_name_label')}:</span>{' '}
              <span className="font-display font-bold text-slate-900 text-sm">{purchase.seller_name}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">{t('seller_mobile_label')}:</span>{' '}
              <span className="font-mono font-bold text-slate-800">{purchase.seller_mobile || 'उपलब्ध नहीं'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold">{t('seller_village_label')}:</span>{' '}
              <span className="font-semibold text-slate-800">{purchase.seller_village || 'लागू नहीं'}</span>
            </div>
          </div>
        </div>

        {/* Packet-wise Weights Table */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              बोरी-वार तौल विवरण (Packet-wise Weighed Sacks)
            </h3>
            <span className="text-2xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
              कुल: {purchase.total_packets} बोरी
            </span>
          </div>

          <div className="border border-slate-300 rounded-2xl overflow-hidden shadow-2xs">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#062319] text-emerald-200 font-display font-bold">
                <tr>
                  <th className="py-2.5 px-3.5 text-center w-14">क्र.सं.</th>
                  <th className="py-2.5 px-3.5">बोरी वजन (किग्रा)</th>
                  <th className="py-2.5 px-3.5 text-right">दर (₹/किग्रा)</th>
                  <th className="py-2.5 px-3.5 text-right">मूल्य (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-medium">
                {packets.map((pkt) => (
                  <tr key={pkt.id || pkt.serial_no} className="even:bg-slate-50/70">
                    <td className="py-2 px-3.5 text-center text-slate-500 font-bold">{pkt.serial_no}</td>
                    <td className="py-2 px-3.5 font-mono font-bold text-slate-900">
                      {Number(pkt.packet_weight).toFixed(3)} kg
                    </td>
                    <td className="py-2 px-3.5 text-right text-slate-600 font-mono">
                      ₹{Number(pkt.rate_applied).toFixed(2)}
                    </td>
                    <td className="py-2 px-3.5 text-right font-display font-bold text-slate-900">
                      {formatCurrency(pkt.packet_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Financial Summary Box */}
        <div className="border-2 border-emerald-900/30 rounded-2xl p-4 sm:p-5 bg-emerald-50/40 mb-5 shadow-inner">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs sm:text-sm border-b border-emerald-900/20 pb-3 mb-3">
            <div>
              <div className="text-slate-500 font-bold">{t('summary_packets')}</div>
              <div className="text-base sm:text-lg font-display font-black text-slate-900">
                {purchase.total_packets} बोरी
              </div>
            </div>
            <div>
              <div className="text-slate-500 font-bold">{t('summary_gross')}</div>
              <div className="text-base sm:text-lg font-mono font-black text-slate-900">
                {Number(purchase.gross_weight).toFixed(3)} kg
              </div>
            </div>
            <div>
              <div className="text-slate-500 font-bold">{t('summary_deduction')}</div>
              <div className="text-base sm:text-lg font-mono font-black text-amber-800">
                {Number(purchase.deduction_weight) > 0 ? `-${Number(purchase.deduction_weight).toFixed(3)} kg` : '0.000 kg'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 font-bold">{t('summary_net')}</div>
              <div className="text-base sm:text-lg font-mono font-black text-emerald-950">
                {netNum.toFixed(3)} kg <span className="text-xs text-slate-500 font-normal">({quintals} Qtl)</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs sm:text-sm max-w-sm ml-auto">
            <div className="flex justify-between py-1 border-b border-slate-200">
              <span className="text-slate-600 font-bold">तय खरीद दर (Deal Rate):</span>
              <span className="font-display font-bold text-slate-900">₹{Number(purchase.deal_rate).toFixed(2)} / kg</span>
            </div>
            <div className="flex justify-between py-1 text-sm sm:text-base border-b-2 border-emerald-950">
              <span className="font-display font-black text-emerald-950">{t('summary_total_amount')}:</span>
              <span className="font-display font-black text-emerald-950 text-lg">
                {formatCurrency(purchase.total_amount)}
              </span>
            </div>
            <div className="flex justify-between py-1 text-slate-700">
              <span className="font-bold">{t('summary_paid_amount')} ({purchase.payment_mode}):</span>
              <span className="font-display font-bold text-emerald-800">{formatCurrency(purchase.paid_amount)}</span>
            </div>
            <div className="flex justify-between py-1 text-sm sm:text-base">
              <span className="font-display font-black text-red-900">{t('summary_balance')}:</span>
              <span className={`font-display font-black ${balanceNum > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                {formatCurrency(purchase.balance_amount)}
              </span>
            </div>
          </div>
        </div>

        {/* Payments Installments History */}
        {payments.length > 1 && (
          <div className="mb-5 border border-slate-200 rounded-2xl p-3.5 bg-slate-50/60 text-xs">
            <h4 className="font-display font-bold text-slate-800 mb-2">भुगतान इतिहास (Installment Records):</h4>
            <div className="space-y-1.5">
              {payments.map((p, idx) => (
                <div key={p.id} className="flex justify-between text-slate-600 border-b border-slate-200/60 pb-1">
                  <span>
                    #{idx + 1} • {p.formatted_date || p.payment_date} ({p.payment_mode})
                  </span>
                  <span className="font-display font-bold text-slate-900">{formatCurrency(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Perforated Divider */}
        <div className="perforated-divider my-6" />

        {/* Signatures & Footer Notice */}
        <div className="pt-2">
          <p className="text-2xs sm:text-xs text-center text-slate-500 italic mb-6">
            {bizSettings?.receipt_footer || 'नोट: माल की तौल मौके पर विक्रेता की संतुष्टि के उपरांत की गई है।'}
          </p>

          <div className="flex justify-between items-end px-4 sm:px-12 pt-4 text-xs text-slate-700">
            <div className="text-center">
              <div className="w-40 border-b border-dashed border-slate-400 mb-1" />
              <div className="font-display font-bold">हस्ताक्षर विक्रेता / किसान</div>
              <div className="text-2xs text-slate-400">({purchase.seller_name})</div>
            </div>

            <div className="text-center">
              <div className="w-40 border-b border-dashed border-slate-400 mb-1" />
              <div className="font-display font-bold">अधिकृत हस्ताक्षर / मोहर</div>
              <div className="text-2xs text-slate-500">वास्ते {bizSettings?.business_name || 'सुजीत तेल मिल'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ADDITIONAL PAYMENT MODAL */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-display font-bold text-base text-slate-900 flex items-center gap-1.5">
                <DollarSign className="w-5 h-5 text-emerald-700" />
                अतिरिक्त भुगतान दर्ज करें
              </h3>
              <button
                onClick={() => setShowPayModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="bg-amber-50 p-3 rounded-2xl border border-amber-200 text-xs">
              <span className="text-amber-800 font-bold block">वर्तमान शेष बकाया:</span>
              <span className="font-display font-black text-amber-950 text-base">{formatCurrency(balanceNum)}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                भुगतान राशि (₹) *
              </label>
              <input
                type="number"
                step="1"
                min="1"
                max={balanceNum}
                value={additionalAmount}
                onChange={(e) => setAdditionalAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border-2 border-emerald-700 rounded-2xl text-lg font-display font-bold focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                भुगतान माध्यम
              </label>
              <select
                value={additionalMode}
                onChange={(e) => setAdditionalMode(e.target.value as any)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold"
              >
                <option value="Cash">नकद (Cash)</option>
                <option value="UPI">UPI (Google Pay / PhonePe)</option>
                <option value="Bank Transfer">बैंक ट्रांसफर (NEFT/RTGS)</option>
                <option value="Other">अन्य</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                टिप्पणी (वैकल्पिक)
              </label>
              <input
                type="text"
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                placeholder="उदा. फोनपे द्वारा शेष चुकता किया"
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-2xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPayModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={isSubmittingPay}
                onClick={handleSaveAdditionalPayment}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {isSubmittingPay ? 'सहेज रहे हैं...' : 'भुगतान सुरक्षित करें'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
