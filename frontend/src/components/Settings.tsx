// src/components/Settings.tsx - Business Settings & System Configuration

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { BusinessSettings, Language } from '../types';
import {
  Settings as SettingsIcon,
  Save,
  Download,
  RotateCcw,
  Building,
  Globe,
  FileCode,
} from 'lucide-react';

export const Settings: React.FC = () => {
  const { t, language, setLanguage, settings, refreshSettings, showToast } = useApp();

  const [form, setForm] = useState<BusinessSettings>({
    business_name: '',
    proprietor_name: '',
    gstin: '',
    mobile_primary: '',
    mobile_secondary: '',
    address: '',
    default_language: 'hi',
    default_unit: 'kg',
    receipt_prefix: 'STM-2026',
    upi_id: '',
    receipt_footer: '',
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm(settings);
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await api.saveSettings(form);
      if (res.success) {
        showToast('व्यापारिक सेटिंग्स सफलतापूर्वक सुरक्षित की गईं!', 'success');
        await refreshSettings();
        if (form.default_language && form.default_language !== language) {
          setLanguage(form.default_language);
        }
      }
    } catch (err: any) {
      showToast(err.message || 'सेटिंग्स सहेजने में त्रुटि', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    window.open('/api/settings.php?action=backup', '_blank');
    showToast('डेटाबेस बैकअप फ़ाइल डाउनलोड हो रही है...', 'info');
  };

  const handleResetDemoData = async () => {
    if (!window.confirm('क्या आप सचमुच डेमो डेटा रीसेट करना चाहते हैं?')) return;
    setIsResetting(true);
    try {
      const res = await fetch('/api/settings.php?action=reset_demo', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast('डेमो डेटा सफलतापूर्वक रीसेट किया गया!', 'success');
        await refreshSettings();
      }
    } catch {
      showToast('रीसेट में त्रुटि', 'error');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-32">
      {/* Header */}
      <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs">
        <h1 className="text-lg sm:text-xl font-display font-black text-slate-900 flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-emerald-800" />
          {t('settings_title')}
        </h1>
        <p className="text-xs text-slate-500 mt-1 font-medium">
          यह जानकारी सीधे आपकी डिजिटल रसीदों एवं व्यापारिक रिपोर्ट पर दिखाई देगी।
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {/* Business Information Card */}
        <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
          <h2 className="text-xs sm:text-sm font-display font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2 border-b pb-2.5">
            <Building className="w-4 h-4 text-emerald-800" />
            {t('business_info_section')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                व्यापारिक प्रतिष्ठान का नाम *
              </label>
              <input
                type="text"
                required
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('proprietor_label')} *
              </label>
              <input
                type="text"
                required
                value={form.proprietor_name}
                onChange={(e) => setForm({ ...form, proprietor_name: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('phone_primary_label')} *
              </label>
              <input
                type="text"
                required
                value={form.mobile_primary}
                onChange={(e) => setForm({ ...form, mobile_primary: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-mono focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('phone_secondary_label')}
              </label>
              <input
                type="text"
                value={form.mobile_secondary || ''}
                onChange={(e) => setForm({ ...form, mobile_secondary: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-mono focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('gstin_label')}
              </label>
              <input
                type="text"
                value={form.gstin || ''}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-mono focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('upi_label')}
              </label>
              <input
                type="text"
                value={form.upi_id || ''}
                onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
                placeholder="9876543210@upi"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-mono focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('address_label')} *
              </label>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* System & Receipt Preferences */}
        <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
          <h2 className="text-xs sm:text-sm font-display font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2 border-b pb-2.5">
            <Globe className="w-4 h-4 text-emerald-800" />
            {t('preferences_section')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('default_language_label')}
              </label>
              <select
                value={form.default_language}
                onChange={(e) => setForm({ ...form, default_language: e.target.value as Language })}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold"
              >
                <option value="hi">हिंदी (Hindi)</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('default_unit_label')}
              </label>
              <select
                value={form.default_unit}
                onChange={(e) => setForm({ ...form, default_unit: e.target.value as any })}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-bold"
              >
                <option value="kg">किलोग्राम (KG)</option>
                <option value="quintal">कुंतल (Quintal - 100 KG)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('receipt_prefix_label')}
              </label>
              <input
                type="text"
                value={form.receipt_prefix}
                onChange={(e) => setForm({ ...form, receipt_prefix: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-mono focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                रसीद पाद टिप्पणी (Receipt Footer Notice)
              </label>
              <input
                type="text"
                value={form.receipt_footer || ''}
                onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-2xl text-xs focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Save Changes Button */}
        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-3.5 px-6 bg-[#062319] hover:bg-emerald-950 active:scale-98 text-emerald-300 font-display font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 cursor-pointer transition-all border border-emerald-500/30"
        >
          <Save className="w-4 h-4" />
          {isSaving ? 'सहेज रहे हैं...' : 'सेटिंग्स सहेजें (Save Settings)'}
        </button>
      </form>

      {/* Backup & Recovery Section */}
      <div className="glass-card rounded-3xl p-5 border border-slate-200/90 shadow-xs space-y-3.5">
        <h2 className="text-xs sm:text-sm font-display font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2 border-b pb-2.5">
          <FileCode className="w-4 h-4 text-emerald-800" />
          {t('backup_section')}
        </h2>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-900 text-white rounded-2xl text-xs font-display font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
          >
            <Download className="w-4 h-4" />
            {t('download_backup_btn')}
          </button>

          <button
            type="button"
            disabled={isResetting}
            onClick={handleResetDemoData}
            className="py-3 px-4 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-2xl text-xs font-display font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {isResetting ? 'रीसेट हो रहा है...' : t('reset_demo_btn')}
          </button>
        </div>
      </div>
    </div>
  );
};
