import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Loader2, Printer, ReceiptText, Search } from 'lucide-react';
import { toast } from 'sonner';
import { GST_RATE } from '../constants';
import { subscribeToInvoices } from '../hotelData';
import { downloadInvoicePdf, openInvoicePdfForPrint } from '../invoicePdf';
import type { Invoice } from '../types';

function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(date: string) {
  return new Date(date).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function PreviousBillsView() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [workingInvoiceId, setWorkingInvoiceId] = useState<string | null>(null);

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

  const filteredInvoices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return invoices;
    }

    return invoices.filter(invoice =>
      invoice.invoiceNumber.toLowerCase().includes(query) ||
      invoice.customer.name.toLowerCase().includes(query) ||
      invoice.customer.phone.includes(query) ||
      formatDate(invoice.date).toLowerCase().includes(query)
    );
  }, [invoices, searchQuery]);

  const totalRevenue = filteredInvoices.reduce((sum, invoice) => sum + invoice.grandTotal, 0);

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
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Previous Bills</h2>
          <p className="text-slate-400">Search, review, print, and download past invoices</p>
        </div>

        <div className="grid grid-cols-2 gap-3 min-w-[360px]">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">Bills Found</p>
            <p className="text-xl font-bold text-white">{filteredInvoices.length}</p>
          </div>
          <div className="bg-amber-700 rounded-xl px-4 py-3 text-white">
            <p className="text-xs text-amber-100">Revenue</p>
            <p className="text-xl font-bold">{formatCurrency(totalRevenue)}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-6 shadow-xl mb-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by invoice number, customer, phone, or date..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-lg p-3.5 pl-12 text-sm outline-none transition-all"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl p-6 shadow-xl">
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
                    <td className="py-4 text-slate-700 text-sm">{formatDate(invoice.date)}</td>
                    <td className="py-4">
                      <p className="font-medium text-slate-800">{invoice.customer.name}</p>
                      <p className="text-xs text-slate-500">{invoice.customer.phone}</p>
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
    </div>
  );
}
