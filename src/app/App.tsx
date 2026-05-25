import { useState } from 'react';
import { History, Receipt, Package, Users } from 'lucide-react';
import { Toaster } from 'sonner';
import BillingView from './components/BillingView';
import ItemsView from './components/ItemsView';
import CustomersView from './components/CustomersView';
import PreviousBillsView from './components/PreviousBillsView';
import { HOTEL_INFO } from './constants';

export default function App() {
  const [activeTab, setActiveTab] = useState<'billing' | 'bills' | 'items' | 'customers'>('billing');

  return (
    <>
      <Toaster position="top-right" richColors />
      <div className="min-h-screen bg-[#0F172A] flex">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-slate-900/50 border-r border-slate-800 p-6 flex flex-col">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white mb-1">{HOTEL_INFO.name}</h1>
          <p className="text-sm text-slate-400">{HOTEL_INFO.appDescription}</p>
        </div>

        <nav className="space-y-2 flex-1">
          <button
            onClick={() => setActiveTab('billing')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-all ${
              activeTab === 'billing'
                ? 'bg-amber-700 text-white shadow-lg shadow-amber-900/30'
                : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span className="font-medium">Billing</span>
          </button>

          <button
            onClick={() => setActiveTab('bills')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-all ${
              activeTab === 'bills'
                ? 'bg-amber-700 text-white shadow-lg shadow-amber-900/30'
                : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
            }`}
          >
            <History className="w-5 h-5" />
            <span className="font-medium">Previous Bills</span>
          </button>

          <button
            onClick={() => setActiveTab('items')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-all ${
              activeTab === 'items'
                ? 'bg-amber-700 text-white shadow-lg shadow-amber-900/30'
                : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
            }`}
          >
            <Package className="w-5 h-5" />
            <span className="font-medium">Menu Items</span>
          </button>

          <button
            onClick={() => setActiveTab('customers')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-all ${
              activeTab === 'customers'
                ? 'bg-amber-700 text-white shadow-lg shadow-amber-900/30'
                : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="font-medium">Customers</span>
          </button>
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-800">
          <p className="text-xs text-slate-500 text-center">
            © 2026 {HOTEL_INFO.systemName}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-auto">
        {activeTab === 'billing' && <BillingView />}
        {activeTab === 'bills' && <PreviousBillsView />}
        {activeTab === 'items' && <ItemsView />}
        {activeTab === 'customers' && <CustomersView />}
      </main>
    </div>
    </>
  );
}
