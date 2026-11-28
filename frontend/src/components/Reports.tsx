// src/components/Reports.tsx - Business Analytics & Procurement Reports

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatCurrency, formatWeight } from '../utils/formatters';
import {
  TrendingUp,
  Download,
  Calendar,
  Wheat,
  DollarSign,
  Users,
  Scale,
  Printer,
  FileSpreadsheet,
} from 'lucide-react';

export const Reports: React.FC = () => {
  const { t, showToast } = useApp();

  const [range, setRange] = useState<'today' | 'yesterday' | 'this_week' | 'this_month' | 'last_month' | 'all'>('this_month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const [reportData, setReportData] = useState<any>(null);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const data = await api.getReports(range, startDate, endDate);
      if (data.success) {
        setReportData(data);
      }
    } catch {
      showToast('रिपोर्ट लोड करने में त्रुटि', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [range, startDate, endDate]);

  const handleDownloadCsv = () => {
    const url = api.getReportCsvUrl(range, startDate, endDate);
    window.open(url, '_blank');
    showToast('Excel/CSV रिपोर्ट डाउनलोड हो रही है...', 'info');
  };

  const summary = reportData?.summary;
  const grainBreakdown = reportData?.grain_breakdown || [];
  const topSellers = reportData?.top_sellers || [];

  return (
    <div className="space-y-4 pb-32">
      {/* Title & Actions Bar */}
      <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-display font-black text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-800" />
              {t('reports_title')}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 font-medium">
              सक्रिय अवधि: <span className="font-bold text-slate-800">{reportData?.range_title || 'मासिक सारांश'}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadCsv}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-display font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {t('export_csv')}
            </button>
            <button
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {t('print_receipt')}
            </button>
          </div>
        </div>

        {/* Range Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'today', label: t('today') },
            { id: 'yesterday', label: t('yesterday') },
            { id: 'this_week', label: t('this_week') },
            { id: 'this_month', label: t('this_month') },
            { id: 'all', label: t('all_time') },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setRange(item.id as any)}
              className={`px-3.5 py-1.5 rounded-xl font-display font-bold transition-all shrink-0 cursor-pointer ${
                range === item.id
                  ? 'bg-[#062319] text-emerald-300 shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500 text-sm font-bold font-display">
          <div className="w-8 h-8 border-3 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          {t('loading')}
        </div>
      ) : summary ? (
        <>
          {/* Key Metric Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="glass-card p-4.5 rounded-3xl border border-slate-200/90 shadow-xs">
              <span className="text-2xs font-bold uppercase tracking-wider text-slate-500 block">
                कुल खरीद व्यय (₹)
              </span>
              <span className="text-xl sm:text-2xl font-display font-black text-slate-900 mt-1 block">
                {formatCurrency(summary.total_purchase_amount)}
              </span>
              <span className="text-2xs text-slate-500 font-medium">{summary.total_transactions} कुल सौदे</span>
            </div>

            <div className="glass-card p-4.5 rounded-3xl border border-slate-200/90 shadow-xs">
              <span className="text-2xs font-bold uppercase tracking-wider text-slate-500 block">
                कुल वजन (कुंतल)
              </span>
              <span className="text-xl sm:text-2xl font-display font-black text-teal-950 mt-1 block">
                {summary.total_quintals} Qtl
              </span>
              <span className="text-2xs text-slate-500 font-medium">
                ({Number(summary.total_net_weight_kg).toFixed(1)} kg • {summary.total_packets} बोरी)
              </span>
            </div>

            <div className="glass-card p-4.5 rounded-3xl border border-slate-200/90 shadow-xs">
              <span className="text-2xs font-bold uppercase tracking-wider text-slate-500 block">
                कुल चुकता भुगतान
              </span>
              <span className="text-xl sm:text-2xl font-display font-black text-emerald-800 mt-1 block">
                {formatCurrency(summary.total_paid_amount)}
              </span>
              <span className="text-2xs text-emerald-700 font-bold">नकद एवं ऑनलाइन</span>
            </div>

            <div className="glass-card p-4.5 rounded-3xl border border-slate-200/90 shadow-xs">
              <span className="text-2xs font-bold uppercase tracking-wider text-slate-500 block">
                शेष बकाया उधारी
              </span>
              <span className="text-xl sm:text-2xl font-display font-black text-red-700 mt-1 block">
                {formatCurrency(summary.total_balance_due)}
              </span>
              <span className="text-2xs text-slate-500 font-medium">{summary.unique_sellers_count} किसान विक्रेता</span>
            </div>
          </div>

          {/* Grain-wise Procurement Performance */}
          <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
            <h2 className="text-sm font-display font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <Wheat className="w-4 h-4 text-emerald-800" />
              {t('grain_wise_analytics')}
            </h2>

            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-100 text-slate-700 font-display font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5">अनाज प्रकार</th>
                    <th className="py-2.5 px-3.5 text-center">सौदे</th>
                    <th className="py-2.5 px-3.5 text-right">कुल बोरियां</th>
                    <th className="py-2.5 px-3.5 text-right">वजन (कुंतल)</th>
                    <th className="py-2.5 px-3.5 text-right">औसत दर (₹/Kg)</th>
                    <th className="py-2.5 px-3.5 text-right font-black">कुल मूल्य (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {grainBreakdown.map((gb: any) => (
                    <tr key={gb.grain_type} className="hover:bg-emerald-50/30">
                      <td className="py-2.5 px-3.5 font-display font-bold text-slate-900">{gb.grain_type}</td>
                      <td className="py-2.5 px-3.5 text-center text-slate-600 font-mono">{gb.transaction_count}</td>
                      <td className="py-2.5 px-3.5 text-right text-slate-600 font-mono">{gb.packet_count}</td>
                      <td className="py-2.5 px-3.5 text-right font-display font-bold text-teal-950">
                        {gb.total_quintals} Qtl
                      </td>
                      <td className="py-2.5 px-3.5 text-right text-slate-700 font-mono">₹{gb.avg_deal_rate}</td>
                      <td className="py-2.5 px-3.5 text-right font-display font-black text-slate-900">
                        {formatCurrency(gb.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Sellers Table */}
          {topSellers.length > 0 && (
            <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
              <h2 className="text-sm font-display font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-800" />
                {t('top_sellers_list')}
              </h2>

              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-slate-700 font-display font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3.5">किसान का नाम</th>
                      <th className="py-2.5 px-3.5">गांव</th>
                      <th className="py-2.5 px-3.5 text-center">सौदे</th>
                      <th className="py-2.5 px-3.5 text-right">कुल वजन</th>
                      <th className="py-2.5 px-3.5 text-right font-black">कुल खरीद मूल्य</th>
                      <th className="py-2.5 px-3.5 text-right">बकाया</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {topSellers.map((ts: any, i: number) => (
                      <tr key={i} className="hover:bg-emerald-50/30">
                        <td className="py-2.5 px-3.5 font-display font-bold text-slate-900">{ts.seller_name}</td>
                        <td className="py-2.5 px-3.5 text-slate-600">{ts.seller_village || '—'}</td>
                        <td className="py-2.5 px-3.5 text-center text-slate-600 font-mono">{ts.purchases_count}</td>
                        <td className="py-2.5 px-3.5 text-right font-display font-bold text-teal-950">
                          {(Number(ts.total_weight_kg) / 100).toFixed(2)} Qtl
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-display font-black text-slate-900">
                          {formatCurrency(ts.total_amount)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-display font-bold text-red-700">
                          {Number(ts.pending_balance) > 0 ? formatCurrency(ts.pending_balance) : '✓ 0.00'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-12 glass-card rounded-3xl border border-slate-200 text-slate-400">
          <p className="text-sm font-semibold">इस अवधि में कोई व्यापारिक डेटा नहीं है।</p>
        </div>
      )}
    </div>
  );
};
