import { useState } from 'react';
import { BarChart3, ChefHat, History, Package, Receipt, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { Toaster } from 'sonner';
import BillingView from './components/BillingView';
import ItemsView from './components/ItemsView';
import CustomersView from './components/CustomersView';
import PreviousBillsView from './components/PreviousBillsView';
import ReportsView from './components/ReportsView';
import { HOTEL_INFO } from './constants';

type ActiveTab = 'reports' | 'billing' | 'bills' | 'items' | 'customers';

const navItems = [
  { id: 'reports', label: 'Reports', icon: BarChart3, description: 'Analytics' },
  { id: 'billing', label: 'Billing', icon: Receipt, description: 'POS checkout' },
  { id: 'bills', label: 'Previous Bills', icon: History, description: 'Audit trail' },
  { id: 'items', label: 'Menu Items', icon: Package, description: 'Catalog' },
  { id: 'customers', label: 'Customers', icon: Users, description: 'Guest CRM' },
] satisfies Array<{
  id: ActiveTab;
  label: string;
  icon: typeof BarChart3;
  description: string;
}>;

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('reports');

  return (
    <>
      <Toaster position="top-right" richColors />
      <div className="flex min-h-screen bg-[radial-gradient(circle_at_top_left,#1e293b_0,#0f172a_38%,#020617_100%)]">
        <aside className="flex w-72 shrink-0 flex-col border-r border-white/10 bg-slate-950/80 p-6 shadow-2xl backdrop-blur">
          <div className="mb-8">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-700 text-white shadow-lg shadow-amber-950/40">
              <ChefHat className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold text-white">{HOTEL_INFO.name}</h1>
            <p className="mt-1 text-sm text-slate-400">{HOTEL_INFO.appDescription}</p>
          </div>

          <div className="mb-6 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-amber-200">
              <Sparkles className="h-4 w-4" />
              <span className="text-sm font-semibold">Pro Mode</span>
            </div>
            <p className="text-xs leading-5 text-slate-300">
              Live billing, customer insights, payment tracking, and export-ready management reports.
            </p>
          </div>

          <nav className="flex-1 space-y-2">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full rounded-2xl px-4 py-3 text-left transition-all ${
                    isActive
                      ? 'bg-amber-600 text-white shadow-lg shadow-amber-950/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      isActive ? 'bg-white/15' : 'bg-slate-900'
                    }`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block font-semibold">{item.label}</span>
                      <span className={isActive ? 'text-xs text-amber-100' : 'text-xs text-slate-500'}>
                        {item.description}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-2 flex items-center gap-2 text-slate-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span className="text-sm font-semibold">Firebase Connected</span>
            </div>
            <p className="text-xs text-slate-500">© 2026 {HOTEL_INFO.systemName}</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-auto">
          {activeTab === 'reports' && <ReportsView />}
          {activeTab === 'billing' && <BillingView />}
          {activeTab === 'bills' && <PreviousBillsView />}
          {activeTab === 'items' && <ItemsView />}
          {activeTab === 'customers' && <CustomersView />}
        </main>
      </div>
    </>
  );
}
