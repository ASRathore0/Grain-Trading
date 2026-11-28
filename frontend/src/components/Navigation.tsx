// src/components/Navigation.tsx - Clean, Modern Fintech Navigation

import React from 'react';
import { useApp } from '../context/AppContext';
import {
  LayoutDashboard,
  Plus,
  ReceiptText,
  TrendingUp,
  UserCheck,
  Settings,
  Languages,
  Wifi,
  WifiOff,
  Wheat,
  RotateCw,
} from 'lucide-react';

export const Navigation: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    language,
    setLanguage,
    t,
    isOnline,
    offlineQueueCount,
    triggerSync,
    settings,
  } = useApp();

  const toggleLanguage = () => {
    setLanguage(language === 'hi' ? 'en' : 'hi');
  };

  const navItems = [
    { id: 'home', label: t('nav_home'), icon: LayoutDashboard },
    { id: 'records', label: t('nav_records'), icon: ReceiptText },
    { id: 'new_purchase', label: t('nav_new_purchase'), icon: Plus, isPrimary: true },
    { id: 'sellers', label: t('nav_sellers'), icon: UserCheck },
    { id: 'settings', label: t('nav_settings'), icon: Settings },
  ] as const;

  return (
    <>
      {/* ========================================================= */}
      {/* DESKTOP SIDEBAR - STICKY IN FLEX FLOW (NEVER OVERLAPS) */}
      {/* ========================================================= */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:sticky md:top-0 md:h-screen md:shrink-0 z-30 bg-white text-slate-800 border-r border-slate-200 select-none">
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between min-h-[72px]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 flex items-center justify-center text-white shadow-xs">
              <Wheat className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-base text-slate-900 leading-tight tracking-tight">
                {settings?.business_name || 'Sujit Tel Mill'}
              </div>
            </div>
          </div>
        </div>

        {/* Primary CTA: New Purchase */}
        <div className="p-4">
          <button
            onClick={() => setActiveTab('new_purchase')}
            className={`w-full py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer ${
              activeTab === 'new_purchase'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{t('nav_new_purchase')}</span>
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {navItems
            .filter((item) => item.id !== 'new_purchase')
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-100'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}

          {/* Reports Link */}
          <button
            onClick={() => setActiveTab('reports')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-colors cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-100'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <TrendingUp
              className={`w-4 h-4 ${
                activeTab === 'reports' ? 'text-emerald-700' : 'text-slate-400'
              }`}
            />
            <span>{t('nav_reports')}</span>
          </button>
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/60">
          <button
            onClick={toggleLanguage}
            className="w-full flex items-center justify-between px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200/80 rounded-xl text-xs font-semibold text-slate-700 shadow-2xs transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-emerald-600" />
              भाषा / Language
            </span>
            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-bold text-2xs">
              {language === 'hi' ? 'हिंदी' : 'EN'}
            </span>
          </button>

          <div className="flex items-center justify-between text-2xs text-slate-500 px-1">
            <span className="flex items-center gap-1.5 font-medium">
              {isOnline ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-slate-700 font-medium">ऑनलाइन POS</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span className="text-amber-700 font-medium">ऑफ़लाइन मोड</span>
                </>
              )}
            </span>

            {offlineQueueCount > 0 && (
              <button
                onClick={triggerSync}
                className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-2xs font-bold flex items-center gap-1 hover:bg-amber-100 cursor-pointer"
              >
                <RotateCw className="w-3 h-3 animate-spin text-amber-600" />
                {offlineQueueCount} पेंडिंग सिंक
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* MOBILE TOP HEADER - SPACIOUS WITH PROMINENT BRAND NAME */}
      {/* ========================================================= */}
      <header className="no-print md:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3.5 min-h-[64px] shadow-2xs flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 flex items-center justify-center text-white shadow-xs shrink-0">
            <Wheat className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-base sm:text-lg text-slate-900 leading-tight tracking-tight">
              {settings?.business_name || 'Sujit Tel Mill'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {offlineQueueCount > 0 && (
            <button
              onClick={triggerSync}
              className="px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-2xs font-bold flex items-center gap-1"
            >
              <RotateCw className="w-3 h-3 animate-spin" />
              {offlineQueueCount}
            </button>
          )}

          <button
            onClick={toggleLanguage}
            className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <Languages className="w-3.5 h-3.5 text-emerald-600" />
            {language === 'hi' ? 'EN' : 'हिंदी'}
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* MOBILE BOTTOM NAVIGATION (Docked Clean Bar) */}
      {/* ========================================================= */}
      <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-lg px-2 py-1.5">
        <div className="flex items-center justify-around max-w-md mx-auto">
          {/* Home */}
          <button
            onClick={() => setActiveTab('home')}
            className={`flex flex-col items-center py-1 px-3 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'home'
                ? 'text-emerald-700 font-bold'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-3xs mt-0.5">{t('nav_home')}</span>
          </button>

          {/* Records */}
          <button
            onClick={() => setActiveTab('records')}
            className={`flex flex-col items-center py-1 px-3 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'records'
                ? 'text-emerald-700 font-bold'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <ReceiptText className="w-5 h-5" />
            <span className="text-3xs mt-0.5">{t('nav_records')}</span>
          </button>

          {/* New Purchase CTA Button */}
          <button
            onClick={() => setActiveTab('new_purchase')}
            className="flex flex-col items-center cursor-pointer group px-2"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white flex items-center justify-center shadow-sm transition-all">
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </div>
            <span className="text-3xs font-bold text-slate-800 mt-0.5">
              {t('nav_new_purchase')}
            </span>
          </button>

          {/* Sellers */}
          <button
            onClick={() => setActiveTab('sellers')}
            className={`flex flex-col items-center py-1 px-3 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'sellers'
                ? 'text-emerald-700 font-bold'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <UserCheck className="w-5 h-5" />
            <span className="text-3xs mt-0.5">{t('nav_sellers')}</span>
          </button>

          {/* Settings */}
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center py-1 px-3 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'text-emerald-700 font-bold'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="text-3xs mt-0.5">{t('nav_settings')}</span>
          </button>
        </div>
      </nav>
    </>
  );
};
