// src/App.tsx - Desktop Flex-Row & Mobile Responsive Shell

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navigation } from './components/Navigation';
import { Dashboard } from './components/Dashboard';
import { NewPurchase } from './components/NewPurchase';
import { Records } from './components/Records';
import { Sellers } from './components/Sellers';
import { Reports } from './components/Reports';
import { Settings } from './components/Settings';
import { DigitalReceipt } from './components/DigitalReceipt';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const MainContent: React.FC = () => {
  const { activeTab, toast } = useApp();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row text-slate-900">
      {/* Toast Notification Container */}
      {toast && (
        <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-200">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 text-xs sm:text-sm font-bold border ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : toast.type === 'error'
                ? 'bg-red-900 text-white border-red-700'
                : 'bg-slate-900 text-slate-100 border-slate-700'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-400" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-sky-400" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Navigation (Sidebar on Desktop, Bottom & Top Bar on Mobile) */}
      <Navigation />

      {/* Main Content Area - Guaranteed NEVER to be overlapped by sidebar */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {activeTab === 'home' && <Dashboard />}
          {activeTab === 'new_purchase' && <NewPurchase />}
          {activeTab === 'records' && <Records />}
          {activeTab === 'sellers' && <Sellers />}
          {activeTab === 'reports' && <Reports />}
          {activeTab === 'settings' && <Settings />}
          {activeTab === 'receipt' && <DigitalReceipt />}
        </main>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}

export default App;
