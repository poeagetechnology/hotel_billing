import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Download, Eye, FileText, Loader2, Printer, ReceiptText, Search, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'sonner';
import { GST_RATE, ORDER_TYPE_OPTIONS, PAYMENT_METHOD_OPTIONS, PAYMENT_STATUS_OPTIONS } from '../constants';
import { subscribeToInvoices } from '../hotelData';
import { downloadInvoicePdf, openInvoicePdfForPrint } from '../invoicePdf';
import {
  buildReportSummary,
  downloadCsv,
  filterInvoices,
  formatCurrency,
  formatDateTime,
  getInvoiceAmountPaid,
  getInvoiceBalanceDue,
  getInvoiceDiscountTotal,
  getInvoicePaymentStatus,
  getOrderTypeLabel,
  getPaymentMethodLabel,
  invoicesToCsv,
  toDateInputValue,
  type DateRangePreset,
  type ReportFilters,
} from '../reporting';
import type { Invoice, OrderType, PaymentMethod, PaymentStatus } from '../types';

export default function PreviousBillsView() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [workingInvoiceId, setWorkingInvoiceId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [filters, setFilters] = useState<ReportFilters>({
    preset: '30d',
    startDate: toDateInputValue(new Date()),
    endDate: toDateInputValue(new Date()),
    paymentStatus: 'all',
    paymentMethod: 'all',
    orderType: 'all',
  });

  useEffect(() => {
    try {
      return subscribeToInvoices(
        (nextInvoices) => {
          setInvoices(nextInvoices);
          setLoading(false);
        },
        (error) => {
          console.error(error);
          toast.error('Unable to load previous bills from Firebase');
          setLoading(false);
        }
      );
    } catch (error) {
      toast.error((error as Error).message);
      setLoading(false);
    }
  }, []);

  const baseInvoices = useMemo(
    () => filterInvoices(invoices, filters),
    [filters, invoices]
  );

  const filteredInvoices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return baseInvoices;
    }

    return baseInvoices.filter(invoice =>
      invoice.invoiceNumber.toLowerCase().includes(query) ||
      invoice.customer.name.toLowerCase().includes(query) ||
      invoice.customer.phone.includes(query) ||
      formatDateTime(invoice.date).toLowerCase().includes(query) ||
      getPaymentMethodLabel(invoice.paymentMethod).toLowerCase().includes(query) ||
      getOrderTypeLabel(invoice.orderType).toLowerCase().includes(query)
    );
  }, [baseInvoices, searchQuery]);

  const summary = useMemo(
    () => buildReportSummary(filteredInvoices, [], { preset: 'all' }),
    [filteredInvoices]
  );

  const updateFilter = <Key extends keyof ReportFilters>(key: Key, value: ReportFilters[Key]) => {
    setFilters(current => ({ ...current, [key]: value }));
  };

  const handleExport = () => {
    if (filteredInvoices.length === 0) {
      toast.error('No bills match the selected filters');
      return;
    }

    downloadCsv(`previous-bills-${new Date().toISOString().slice(0, 10)}.csv`, invoicesToCsv(filteredInvoices));
    toast.success('Previous bills exported as CSV');
  };

  const handlePrint = async (invoice: Invoice) => {
    const printWindow = window.open('', '_blank');

    if (printWindow) {
      printWindow.document.write('<p style="font: 16px Arial; padding: 24px;">Preparing invoice PDF...</p>');
    }

    setWorkingInvoiceId(invoice.id);

    try {
      await openInvoicePdfForPrint(invoice, printWindow);
    } catch (error) {
      console.error(error);
      toast.error('Unable to open invoice PDF');
    } finally {
      setWorkingInvoiceId(null);
    }
  };

  const handleDownload = async (invoice: Invoice) => {
    setWorkingInvoiceId(invoice.id);

    try {
      await downloadInvoicePdf(invoice);
    } catch (error) {
      console.error(error);
      toast.error('Unable to download invoice PDF');
    } finally {
      setWorkingInvoiceId(null);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-300">
            <CalendarDays className="h-3.5 w-3.5 text-amber-400" />
            Invoice Audit
          </div>
          <h2 className="text-3xl font-bold text-white mb-2">Previous Bills</h2>
          <p className="text-slate-400">Search, filter, preview, export, print, and download every invoice</p>
        </div>

        <button
          onClick={handleExport}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white hover:bg-amber-700"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-6 lg:grid-cols-5">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">Bills Found</p>
            <p className="text-xl font-bold text-white">{filteredInvoices.length}</p>
          </div>
          <div className="bg-amber-700 rounded-xl px-4 py-3 text-white">
            <p className="text-xs text-amber-100">Revenue</p>
            <p className="text-xl font-bold">{formatCurrency(summary.totalRevenue)}</p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">GST</p>
            <p className="text-xl font-bold text-white">{formatCurrency(summary.taxCollected)}</p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">Paid</p>
            <p className="text-xl font-bold text-emerald-300">{formatCurrency(summary.amountPaid)}</p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">Due</p>
            <p className="text-xl font-bold text-red-300">{formatCurrency(summary.balanceDue)}</p>
          </div>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-xl mb-8">
        <div className="mb-5 flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-amber-700" />
          <h3 className="font-semibold text-slate-900">Filters & Search</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(280px,1.4fr)_repeat(5,minmax(140px,1fr))]">
          <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice, customer, phone, payment, order type..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-lg p-3.5 pl-12 text-sm outline-none transition-all"
          />
        </div>

          <select
            value={filters.preset}
            onChange={(e) => updateFilter('preset', e.target.value as DateRangePreset)}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="month">This month</option>
            <option value="all">All time</option>
            <option value="custom">Custom</option>
          </select>

          <input
            type="date"
            value={filters.startDate}
            disabled={filters.preset !== 'custom'}
            onChange={(e) => updateFilter('startDate', e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600 disabled:opacity-50"
          />

          <input
            type="date"
            value={filters.endDate}
            disabled={filters.preset !== 'custom'}
            onChange={(e) => updateFilter('endDate', e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600 disabled:opacity-50"
          />

          <select
            value={filters.paymentStatus}
            onChange={(e) => updateFilter('paymentStatus', e.target.value as PaymentStatus | 'all')}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
          >
            <option value="all">All statuses</option>
            {PAYMENT_STATUS_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          <select
            value={filters.paymentMethod}
            onChange={(e) => updateFilter('paymentMethod', e.target.value as PaymentMethod | 'all')}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
          >
            <option value="all">All methods</option>
            {PAYMENT_METHOD_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="mt-4 max-w-xs">
          <select
            value={filters.orderType}
            onChange={(e) => updateFilter('orderType', e.target.value as OrderType | 'all')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
          >
            <option value="all">All order types</option>
            {ORDER_TYPE_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="bg-white rounded-2xl p-6 shadow-xl">
        {loading ? (
          <div className="text-center py-16 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-3" />
            Loading previous bills from Firebase...
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <ReceiptText className="w-10 h-10 mx-auto mb-3" />
            <p className="font-medium">{searchQuery ? 'No bills found' : 'No previous bills yet'}</p>
            <p className="text-sm">Confirmed POS invoices will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Invoice</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Date</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Customer</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Order</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Payment</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Items</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">GST</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Total</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((invoice, index) => (
                  <tr
                    key={invoice.id}
                    className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}
                  >
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-amber-700" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{invoice.invoiceNumber}</p>
                          <p className="text-xs text-slate-500">GST {GST_RATE * 100}%</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 text-slate-700 text-sm">{formatDateTime(invoice.date)}</td>
                    <td className="py-4">
                      <p className="font-medium text-slate-800">{invoice.customer.name}</p>
                      <p className="text-xs text-slate-500">{invoice.customer.phone}</p>
                    </td>
                    <td className="py-4">
                      <p className="text-sm font-medium text-slate-800">{getOrderTypeLabel(invoice.orderType)}</p>
                      <p className="text-xs text-slate-500">{invoice.tableNumber || 'No table/token'}</p>
                    </td>
                    <td className="py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        getInvoicePaymentStatus(invoice) === 'paid'
                          ? 'bg-green-100 text-green-800'
                          : getInvoicePaymentStatus(invoice) === 'partial'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                      }`}>
                        {getInvoicePaymentStatus(invoice)}
                      </span>
                      <p className="mt-1 text-xs text-slate-500">{getPaymentMethodLabel(invoice.paymentMethod)}</p>
                    </td>
                    <td className="py-4 text-right text-slate-700">
                      {invoice.items.reduce((sum, item) => sum + item.quantity, 0)}
                    </td>
                    <td className="py-4 text-right text-slate-700">{formatCurrency(invoice.tax)}</td>
                    <td className="py-4 text-right font-bold text-slate-900">
                      {formatCurrency(invoice.grandTotal)}
                    </td>
                    <td className="py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedInvoice(invoice)}
                          className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                        <button
                          onClick={() => handlePrint(invoice)}
                          disabled={workingInvoiceId === invoice.id}
                          className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-3 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:bg-slate-300"
                        >
                          <Printer className="w-4 h-4" />
                          Print
                        </button>
                        <button
                          onClick={() => handleDownload(invoice)}
                          disabled={workingInvoiceId === invoice.id}
                          className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:text-slate-400"
                        >
                          <Download className="w-4 h-4" />
                          PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <aside className="rounded-2xl bg-white p-6 shadow-xl xl:sticky xl:top-6 xl:h-fit">
        {selectedInvoice ? (
          <div>
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500">Selected Invoice</p>
                <h3 className="text-xl font-bold text-slate-900">{selectedInvoice.invoiceNumber}</h3>
              </div>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close invoice preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="font-semibold text-slate-900">{selectedInvoice.customer.name}</p>
                <p className="text-sm text-slate-500">{selectedInvoice.customer.phone}</p>
                <p className="text-sm text-slate-500">{formatDateTime(selectedInvoice.date)}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="text-slate-500">Order</p>
                  <p className="font-semibold text-slate-900">{getOrderTypeLabel(selectedInvoice.orderType)}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="text-slate-500">Payment</p>
                  <p className="font-semibold text-slate-900">{getPaymentMethodLabel(selectedInvoice.paymentMethod)}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="text-slate-500">Paid</p>
                  <p className="font-semibold text-green-700">{formatCurrency(getInvoiceAmountPaid(selectedInvoice))}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="text-slate-500">Due</p>
                  <p className="font-semibold text-red-700">{formatCurrency(getInvoiceBalanceDue(selectedInvoice))}</p>
                </div>
              </div>

              <div>
                <h4 className="mb-3 font-semibold text-slate-900">Items</h4>
                <div className="space-y-2">
                  {selectedInvoice.items.map(item => (
                    <div key={item.id} className="flex justify-between gap-3 rounded-lg bg-slate-50 p-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">Qty {item.quantity} x {formatCurrency(item.price)}</p>
                      </div>
                      <p className="font-semibold text-slate-900">{formatCurrency(item.total)}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-medium">{formatCurrency(selectedInvoice.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Discounts</span>
                  <span className="font-medium">-{formatCurrency(getInvoiceDiscountTotal(selectedInvoice))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">GST</span>
                  <span className="font-medium">{formatCurrency(selectedInvoice.tax)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base">
                  <span className="font-bold text-slate-900">Grand Total</span>
                  <span className="font-bold text-amber-700">{formatCurrency(selectedInvoice.grandTotal)}</span>
                </div>
              </div>

              {selectedInvoice.notes && (
                <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-semibold">Note</p>
                  <p>{selectedInvoice.notes}</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-[360px] flex-col items-center justify-center text-center text-slate-400">
            <ReceiptText className="mb-3 h-10 w-10" />
            <p className="font-semibold">Select an invoice</p>
            <p className="text-sm">Use View to inspect payment, items, and totals.</p>
          </div>
        )}
      </aside>
      </div>
    </div>
  );
}
