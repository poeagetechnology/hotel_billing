import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  CalendarDays,
  CreditCard,
  Download,
  Loader2,
  ReceiptText,
  TrendingUp,
  Utensils,
  WalletCards,
} from 'lucide-react';
import { toast } from 'sonner';
import { ORDER_TYPE_OPTIONS, PAYMENT_METHOD_OPTIONS, PAYMENT_STATUS_OPTIONS } from '../constants';
import { subscribeToInvoices, subscribeToItems } from '../hotelData';
import {
  buildReportSummary,
  downloadCsv,
  formatCompactCurrency,
  formatCurrency,
  invoicesToCsv,
  toDateInputValue,
  type DateRangePreset,
  type ReportFilters,
} from '../reporting';
import type { Invoice, Item, OrderType, PaymentMethod, PaymentStatus } from '../types';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from './ui/chart';

const revenueChartConfig = {
  revenue: {
    label: 'Revenue',
    color: '#d97706',
  },
  invoices: {
    label: 'Invoices',
    color: '#334155',
  },
} satisfies ChartConfig;

const categoryChartConfig = {
  revenue: {
    label: 'Revenue',
    color: '#059669',
  },
} satisfies ChartConfig;

const paymentColors = ['#d97706', '#0f766e', '#2563eb', '#7c3aed', '#db2777', '#475569'];

function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'slate',
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: typeof TrendingUp;
  tone?: 'amber' | 'green' | 'blue' | 'slate';
}) {
  const tones = {
    amber: 'from-amber-500 to-amber-700 text-amber-50',
    green: 'from-emerald-500 to-emerald-700 text-emerald-50',
    blue: 'from-blue-500 to-blue-700 text-blue-50',
    slate: 'from-slate-700 to-slate-900 text-slate-50',
  };

  return (
    <div className={`rounded-2xl bg-gradient-to-br ${tones[tone]} p-5 shadow-xl`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm opacity-80">{title}</p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
        </div>
        <div className="rounded-xl bg-white/15 p-2.5">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="text-xs opacity-80">{subtitle}</p>
    </div>
  );
}

export default function ReportsView() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<ReportFilters>({
    preset: '30d',
    startDate: toDateInputValue(new Date()),
    endDate: toDateInputValue(new Date()),
    paymentStatus: 'all',
    paymentMethod: 'all',
    orderType: 'all',
  });

  useEffect(() => {
    const unsubs: Array<() => void> = [];

    try {
      unsubs.push(
        subscribeToInvoices(
          (nextInvoices) => {
            setInvoices(nextInvoices);
            setLoading(false);
          },
          (error) => {
            console.error(error);
            toast.error('Unable to load invoices for reports');
            setLoading(false);
          }
        )
      );

      unsubs.push(
        subscribeToItems(
          (nextItems) => setItems(nextItems),
          (error) => {
            console.error(error);
            toast.error('Unable to load item categories for reports');
          }
        )
      );
    } catch (error) {
      toast.error((error as Error).message);
      setLoading(false);
    }

    return () => unsubs.forEach(unsub => unsub());
  }, []);

  const summary = useMemo(
    () => buildReportSummary(invoices, items, filters),
    [filters, invoices, items]
  );

  const updateFilter = <Key extends keyof ReportFilters>(key: Key, value: ReportFilters[Key]) => {
    setFilters(current => ({ ...current, [key]: value }));
  };

  const handleExport = () => {
    if (summary.invoices.length === 0) {
      toast.error('No invoices match the selected filters');
      return;
    }

    downloadCsv(`sales-report-${new Date().toISOString().slice(0, 10)}.csv`, invoicesToCsv(summary.invoices));
    toast.success('Report exported as CSV');
  };

  return (
    <div className="p-6 lg:p-8">
      <div className="mb-8 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200">
            <BarChart3 className="h-3.5 w-3.5" />
            Executive Reports
          </div>
          <h2 className="text-3xl font-bold text-white">Sales & Revenue Command Center</h2>
          <p className="mt-2 max-w-2xl text-slate-400">
            Track revenue, taxes, discounts, customer value, payment mix, and top-selling menu performance.
          </p>
        </div>

        <button
          onClick={handleExport}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-amber-950/30 transition-colors hover:bg-amber-700"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <section className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-6">
          <label className="text-sm text-slate-300">
            Period
            <select
              value={filters.preset}
              onChange={(event) => updateFilter('preset', event.target.value as DateRangePreset)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="month">This month</option>
              <option value="all">All time</option>
              <option value="custom">Custom</option>
            </select>
          </label>

          <label className="text-sm text-slate-300">
            Start Date
            <input
              type="date"
              value={filters.startDate}
              disabled={filters.preset !== 'custom'}
              onChange={(event) => updateFilter('startDate', event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </label>

          <label className="text-sm text-slate-300">
            End Date
            <input
              type="date"
              value={filters.endDate}
              disabled={filters.preset !== 'custom'}
              onChange={(event) => updateFilter('endDate', event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </label>

          <label className="text-sm text-slate-300">
            Payment Status
            <select
              value={filters.paymentStatus}
              onChange={(event) => updateFilter('paymentStatus', event.target.value as PaymentStatus | 'all')}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            >
              <option value="all">All statuses</option>
              {PAYMENT_STATUS_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <label className="text-sm text-slate-300">
            Method
            <select
              value={filters.paymentMethod}
              onChange={(event) => updateFilter('paymentMethod', event.target.value as PaymentMethod | 'all')}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            >
              <option value="all">All methods</option>
              {PAYMENT_METHOD_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <label className="text-sm text-slate-300">
            Order Type
            <select
              value={filters.orderType}
              onChange={(event) => updateFilter('orderType', event.target.value as OrderType | 'all')}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            >
              <option value="all">All types</option>
              {ORDER_TYPE_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {loading ? (
        <div className="rounded-2xl bg-white p-16 text-center text-slate-400 shadow-xl">
          <Loader2 className="mx-auto mb-3 h-7 w-7 animate-spin" />
          Loading reporting data from Firebase...
        </div>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Gross Revenue"
              value={formatCurrency(summary.totalRevenue)}
              subtitle={`${summary.invoiceCount} invoices, ${summary.itemCount} items sold`}
              icon={TrendingUp}
              tone="amber"
            />
            <KpiCard
              title="Average Bill Value"
              value={formatCurrency(summary.averageBillValue)}
              subtitle="Revenue per invoice"
              icon={ReceiptText}
              tone="blue"
            />
            <KpiCard
              title="GST Collected"
              value={formatCurrency(summary.taxCollected)}
              subtitle={`${formatCurrency(summary.discounts)} total discounts`}
              icon={WalletCards}
              tone="green"
            />
            <KpiCard
              title="Outstanding"
              value={formatCurrency(summary.balanceDue)}
              subtitle={`${summary.partialInvoiceCount + summary.unpaidInvoiceCount} invoices need follow-up`}
              icon={CreditCard}
              tone="slate"
            />
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(360px,0.6fr)]">
            <div className="rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Revenue Trend</h3>
                  <p className="text-sm text-slate-500">Daily sales and invoice volume for the selected period</p>
                </div>
                <CalendarDays className="h-5 w-5 text-amber-600" />
              </div>
              <ChartContainer config={revenueChartConfig} className="h-[320px] w-full">
                <AreaChart data={summary.dailySales}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} tickFormatter={formatCompactCurrency} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--color-revenue)"
                    fill="var(--color-revenue)"
                    fillOpacity={0.18}
                    strokeWidth={3}
                  />
                </AreaChart>
              </ChartContainer>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-5">
                <h3 className="text-lg font-bold text-slate-900">Payment Mix</h3>
                <p className="text-sm text-slate-500">Where revenue is collected</p>
              </div>
              {summary.paymentBreakdown.length === 0 ? (
                <div className="flex h-[320px] items-center justify-center text-center text-slate-400">
                  No payment data for this filter.
                </div>
              ) : (
                <ChartContainer config={categoryChartConfig} className="h-[320px] w-full">
                  <PieChart>
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <Pie data={summary.paymentBreakdown} dataKey="total" nameKey="method" innerRadius={68} outerRadius={110}>
                      {summary.paymentBreakdown.map((entry, index) => (
                        <Cell key={entry.method} fill={paymentColors[index % paymentColors.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
              )}
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Top Menu Items</h3>
                  <p className="text-sm text-slate-500">Best sellers by revenue</p>
                </div>
                <Utensils className="h-5 w-5 text-amber-600" />
              </div>
              <div className="space-y-3">
                {summary.topItems.length === 0 ? (
                  <p className="py-10 text-center text-slate-400">No item sales found.</p>
                ) : (
                  summary.topItems.map((item, index) => (
                    <div key={item.name} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-sm font-bold text-amber-800">
                          {index + 1}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.quantity} sold</p>
                        </div>
                      </div>
                      <p className="font-bold text-slate-900">{formatCurrency(item.revenue)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-5">
                <h3 className="text-lg font-bold text-slate-900">Category Performance</h3>
                <p className="text-sm text-slate-500">Revenue by menu category</p>
              </div>
              <ChartContainer config={categoryChartConfig} className="h-[320px] w-full">
                <BarChart data={summary.categorySales}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="category" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} tickFormatter={formatCompactCurrency} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-xl">
              <h3 className="mb-1 text-lg font-bold text-slate-900">High-Value Customers</h3>
              <p className="mb-5 text-sm text-slate-500">Guests ranked by spend in the selected period</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-600">
                      <th className="pb-3 font-semibold">Customer</th>
                      <th className="pb-3 text-right font-semibold">Visits</th>
                      <th className="pb-3 text-right font-semibold">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.customerValue.map(customer => (
                      <tr key={`${customer.phone}-${customer.customerName}`} className="border-b border-slate-100 last:border-0">
                        <td className="py-3">
                          <p className="font-semibold text-slate-900">{customer.customerName}</p>
                          <p className="text-xs text-slate-500">{customer.phone}</p>
                        </td>
                        <td className="py-3 text-right text-slate-700">{customer.visits}</td>
                        <td className="py-3 text-right font-bold text-slate-900">{formatCurrency(customer.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-xl">
              <h3 className="mb-1 text-lg font-bold text-slate-900">Operational Snapshot</h3>
              <p className="mb-5 text-sm text-slate-500">Order type and payment status health</p>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-green-50 p-4 text-center">
                  <p className="text-2xl font-bold text-green-700">{summary.paidInvoiceCount}</p>
                  <p className="text-xs font-medium text-green-800">Paid</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-4 text-center">
                  <p className="text-2xl font-bold text-amber-700">{summary.partialInvoiceCount}</p>
                  <p className="text-xs font-medium text-amber-800">Partial</p>
                </div>
                <div className="rounded-xl bg-red-50 p-4 text-center">
                  <p className="text-2xl font-bold text-red-700">{summary.unpaidInvoiceCount}</p>
                  <p className="text-xs font-medium text-red-800">Unpaid</p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {summary.orderTypeBreakdown.map(order => (
                  <div key={order.orderType} className="rounded-xl border border-slate-100 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">{order.orderType}</p>
                        <p className="text-xs text-slate-500">{order.count} invoices</p>
                      </div>
                      <p className="font-bold text-slate-900">{formatCurrency(order.total)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
