// src/context/AppContext.tsx - Global State Context

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Language, BusinessSettings } from '../types';
import { getTranslation } from '../utils/translations';
import { api } from '../services/api';

type Tab = 'home' | 'new_purchase' | 'records' | 'reports' | 'sellers' | 'settings' | 'receipt';

interface AppContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: any) => string;
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
  activeReceiptId: number | string | null;
  viewReceipt: (idOrReceipt: number | string) => void;
  settings: BusinessSettings | null;
  refreshSettings: () => Promise<void>;
  isOnline: boolean;
  offlineQueueCount: number;
  triggerSync: () => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
}

const defaultSettings: BusinessSettings = {
  business_name: 'Sujit Tel Mill',
  proprietor_name: 'Sujit Kumar',
  gstin: '09AABCU9603R1ZM',
  mobile_primary: '9876543210',
  mobile_secondary: '9412345678',
  address: 'Near Krishi Mandi Gate, Station Road, Hathras (U.P.) - 204101',
  default_language: 'hi',
  default_unit: 'kg',
  receipt_prefix: 'STM-2026',
  upi_id: '9876543210@upi',
  grains_list_array: ['Wheat (गेहूं)', 'Rice (चावल)', 'Paddy (धान)', 'Maize (मक्का)', 'Mustard (सरसों)', 'Barley (जौ)', 'Gram (चना)', 'Soyabean (सोयाबीन)'],
  receipt_footer: 'नोट: माल की तौल मौके पर विक्रेता की संतुष्टि के उपरांत की गई है।',
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('grain_trader_lang') as Language) || 'hi';
  });

  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [activeReceiptId, setActiveReceiptId] = useState<number | string | null>(null);
  const [settings, setSettings] = useState<BusinessSettings | null>(defaultSettings);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(0);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('grain_trader_lang', lang);
  };

  const t = (key: any): string => {
    return getTranslation(key, language);
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const viewReceipt = (idOrReceipt: number | string) => {
    setActiveReceiptId(idOrReceipt);
    setActiveTab('receipt');
  };

  const refreshSettings = async () => {
    try {
      const data = await api.getSettings();
      if (data.success && data.settings) {
        setSettings({
          ...defaultSettings,
          ...data.settings,
          grains_list_array: data.settings.grains_list_array || defaultSettings.grains_list_array,
        });
      }
    } catch {
      // Fallback to default
    }
  };

  const updateQueueCount = () => {
    const queue = api.getOfflineQueue();
    setOfflineQueueCount(queue.length);
  };

  const triggerSync = async () => {
    if (!isOnline) {
      showToast(t('offline_badge'), 'info');
      return;
    }
    try {
      const res = await api.syncOfflineQueue();
      if (res.success && res.synced > 0) {
        showToast(`${res.synced} purchase(s) synced successfully`, 'success');
        updateQueueCount();
      }
    } catch (err: any) {
      showToast(err.message || 'Sync failed', 'error');
    }
  };

  useEffect(() => {
    refreshSettings();
    updateQueueCount();

    const handleOnline = () => {
      setIsOnline(true);
      triggerSync();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        activeTab,
        setActiveTab,
        activeReceiptId,
        viewReceipt,
        settings,
        refreshSettings,
        isOnline,
        offlineQueueCount,
        triggerSync,
        showToast,
        toast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
