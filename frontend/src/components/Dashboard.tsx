// src/components/Dashboard.tsx - Clean, Modern Fintech Dashboard

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { DashboardStats, Purchase } from '../types';
import { formatCurrency, formatWeight } from '../utils/formatters';
import {
  Wheat,
  Plus,
  TrendingUp,
  Users,
  DollarSign,
  Scale,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  CreditCard,
  ChevronRight,
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { t, language, setActiveTab, viewReceipt, settings } = useApp();

  const [filter, setFilter] = useState<'today' | 'yesterday' | 'this_week' | 'all'>('today');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [grainBreakdown, setGrainBreakdown] = useState<any[]>([]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('greeting_morning');
    if (hour < 17) return t('greeting_afternoon');
    return t('greeting_evening');
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const data = await api.getDashboard(filter);
      if (data.success) {
        setStats(data.stats);
        setPurchases(data.purchases || []);
        setGrainBreakdown(data.grain_breakdown || []);
      }
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [filter]);

  return (
    <div className="space-y-4 pb-24">
      {/* Top Welcome Executive Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-2xs border border-slate-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold mb-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{settings?.business_name || 'Sujit Tel Mill'} • दैनिक मंडी व्यापार</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {getGreeting()}, {settings?.proprietor_name || 'सुजीत कुमार'}!
            </h1>

            <p className="text-xs sm:text-sm text-slate-500">
              {new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>

          <button
            onClick={() => setActiveTab('new_purchase')}
            className="self-start sm:self-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-semibold rounded-xl shadow-xs flex items-center gap-2 text-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{t('start_first_purchase')}</span>
            <ChevronRight className="w-4 h-4 opacity-80" />
          </button>
        </div>
      </div>

      {/* Segmented Filter Control */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              { id: 'today', label: t('today') },
              { id: 'yesterday', label: t('yesterday') },
              { id: 'this_week', label: t('this_week') },
              { id: 'all', label: t('all_time') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          onClick={loadDashboard}
          title="Refresh"
          className="p-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-xl transition-colors shadow-2xs cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* 6 Key Statistics Grid (Clean Fintech Cards with NO OVERLAPPING TEXT) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Stat 1: Total Purchases Value */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500">
                {t('stats_today_purchases')}
              </span>
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-slate-900">
              {formatCurrency(stats?.total_purchases_amount || 0)}
            </div>
          </div>
          <div className="text-2xs text-slate-500 mt-2 pt-2 border-t border-slate-100 font-medium">
            {stats?.total_transactions_count || 0} {t('stats_transactions')}
          </div>
        </div>

        {/* Stat 2: Grain Weight */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500">
                {t('stats_today_grain')}
              </span>
              <Scale className="w-4 h-4 text-teal-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-teal-900">
              {stats?.total_quintals || 0} <span className="text-xs font-normal text-slate-500">कुंतल</span>
            </div>
          </div>
          <div className="text-2xs text-slate-500 mt-2 pt-2 border-t border-slate-100 font-medium">
            {Number(stats?.total_net_weight_kg || 0).toFixed(1)} kg • {stats?.total_packets_count || 0} बोरी
          </div>
        </div>

        {/* Stat 3: Sellers Visited */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500">
                {t('stats_sellers_visited')}
              </span>
              <Users className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-slate-900">
              {stats?.sellers_visited_count || 0} <span className="text-xs font-normal text-slate-500">किसान</span>
            </div>
          </div>
          <div className="text-2xs text-slate-500 mt-2 pt-2 border-t border-slate-100 font-medium">
            घर पर जाकर तौल
          </div>
        </div>

        {/* Stat 4: Amount Paid */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500">
                {t('stats_amount_paid')}
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-emerald-700">
              {formatCurrency(stats?.total_amount_paid || 0)}
            </div>
          </div>
          <div className="text-2xs text-slate-500 mt-2 pt-2 border-t border-slate-100 font-medium">
            नकद एवं ऑनलाइन भुगतान
          </div>
        </div>

        {/* Stat 5: Pending Balance */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500">
                {t('stats_pending_payment')}
              </span>
              <AlertCircle className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-amber-700">
              {formatCurrency(stats?.total_pending_balance || 0)}
            </div>
          </div>
          <div className="text-2xs text-slate-500 mt-2 pt-2 border-t border-slate-100 font-medium">
            शेष देय उधारी
          </div>
        </div>

        {/* Stat 6: Total Transactions */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-500">
                {t('stats_transactions')}
              </span>
              <TrendingUp className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-lg sm:text-xl font-bold text-slate-900">
              {stats?.total_transactions_count || 0}
            </div>
          </div>
          <div className="text-2xs text-slate-500 mt-2 pt-2 border-t border-slate-100 font-medium">
            डिजिटल रसीदें जारी
          </div>
        </div>
      </div>

      {/* Grain Procurement Distribution */}
      {grainBreakdown.length > 0 && (
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <Wheat className="w-4 h-4 text-emerald-600" />
            <span>{t('grain_distribution')}</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {grainBreakdown.map((g) => (
              <div
                key={g.grain_type}
                className="p-3.5 bg-slate-50/70 hover:bg-slate-50 rounded-xl border border-slate-200/80 transition-colors"
              >
                <div className="font-bold text-slate-900 text-sm">
                  {g.grain_type}
                </div>
                <div className="flex items-center justify-between mt-1.5 text-xs">
                  <span className="text-slate-500">वजन:</span>
                  <span className="font-semibold text-slate-800">
                    {(Number(g.total_weight_kg) / 100).toFixed(2)} Qtl
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs mt-1 pt-1 border-t border-slate-200/50">
                  <span className="text-slate-500">कुल मूल्य:</span>
                  <span className="font-bold text-emerald-700">
                    {formatCurrency(g.total_amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily Purchases Feed */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {t('recent_purchases_title')}
            </h2>
            <p className="text-xs text-slate-500 font-medium">{stats?.period_label}</p>
          </div>

          <button
            onClick={() => setActiveTab('records')}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <span>{t('all_time')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {purchases.length > 0 ? (
          <div className="divide-y divide-slate-100/90">
            {purchases.map((p) => (
              <div
                key={p.id}
                onClick={() => viewReceipt(p.id)}
                className="p-4 hover:bg-slate-50/80 transition-colors cursor-pointer flex items-center justify-between gap-3.5"
              >
                {/* Left: Seller Details & Grain Summary (No icon, No receipt no) */}
                <div className="min-w-0 space-y-1">
                  <div className="font-bold text-slate-900 text-sm sm:text-base truncate leading-tight">
                    {p.seller_name}
                  </div>

                  <div className="text-xs text-slate-600 truncate font-medium">
                    <span className="font-semibold text-slate-800">{p.grain_type}</span>
                    <span className="text-slate-300 mx-1.5">•</span>
                    <span>{p.total_packets} बोरी ({Number(p.net_weight).toFixed(1)} kg)</span>
                  </div>

                  <div className="text-2xs text-slate-400 font-medium">
                    {p.purchase_time_formatted || p.purchase_date}
                  </div>
                </div>

                {/* Right: Total Amount, Status Pill, Balance/Rate */}
                <div className="text-right shrink-0 flex flex-col items-end justify-center">
                  <div className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                    {formatCurrency(p.total_amount)}
                  </div>

                  <div className="mt-1">
                    <span
                      className={`inline-block text-3xs sm:text-2xs font-bold px-2 py-0.5 rounded-md ${
                        p.payment_status === 'Paid'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : p.payment_status === 'Partially Paid'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {p.payment_status === 'Paid'
                        ? t('status_paid')
                        : p.payment_status === 'Partially Paid'
                        ? t('status_partially_paid')
                        : t('status_pending')}
                    </span>
                  </div>

                  {Number(p.balance_amount) > 0 ? (
                    <div className="text-3xs text-rose-600 font-bold mt-1">
                      शेष: {formatCurrency(p.balance_amount)}
                    </div>
                  ) : (
                    <div className="text-3xs text-slate-400 font-medium mt-1">
                      @ ₹{Number(p.deal_rate).toFixed(2)}/kg
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 p-4 text-slate-400">
            <Wheat className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-xs font-semibold">{t('no_purchases_today')}</p>
            <button
              onClick={() => setActiveTab('new_purchase')}
              className="mt-3 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs hover:bg-emerald-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t('start_first_purchase')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
