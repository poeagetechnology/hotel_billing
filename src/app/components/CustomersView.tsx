import { useState, useEffect, useMemo } from 'react';
import { Search, Phone, Mail, User, Crown, ReceiptText, WalletCards } from 'lucide-react';
import { toast } from 'sonner';
import { subscribeToCustomers, subscribeToInvoices } from '../hotelData';
import { formatCurrency, formatDateTime, getInvoiceBalanceDue } from '../reporting';
import type { Customer, Invoice } from '../types';

export default function CustomersView() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingCustomers, setLoadingCustomers] = useState(true);

  useEffect(() => {
    try {
      return subscribeToCustomers(
        (nextCustomers) => {
          setCustomers(nextCustomers);
          setLoadingCustomers(false);
        },
        (error) => {
          console.error(error);
          toast.error('Unable to load customers from Firebase');
          setLoadingCustomers(false);
        }
      );
    } catch (error) {
      toast.error((error as Error).message);
      setLoadingCustomers(false);
    }
  }, []);

  useEffect(() => {
    try {
      return subscribeToInvoices(
        (nextInvoices) => setInvoices(nextInvoices),
        (error) => {
          console.error(error);
          toast.error('Unable to load invoices from Firebase');
        }
      );
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, []);

  const getCustomerStats = (customer: Customer) => {
    const customerInvoices = invoices.filter(inv =>
      inv.customer.id === customer.id || inv.customer.phone === customer.phone
    );
    const totalVisits = customerInvoices.length;
    const totalSpent = customerInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
    const totalDue = customerInvoices.reduce((sum, inv) => sum + getInvoiceBalanceDue(inv), 0);
    const lastInvoice = [...customerInvoices].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
    const averageBill = totalVisits ? totalSpent / totalVisits : 0;

    return { totalVisits, totalSpent, totalDue, lastInvoice, averageBill };
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.phone.includes(searchQuery) ||
    customer.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const customerLeaderboard = useMemo(
    () => customers
      .map(customer => ({ customer, stats: getCustomerStats(customer) }))
      .sort((a, b) => b.stats.totalSpent - a.stats.totalSpent)
      .slice(0, 3),
    [customers, invoices]
  );

  const totalRevenue = invoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
  const totalDue = invoices.reduce((sum, inv) => sum + getInvoiceBalanceDue(inv), 0);

  return (
    <div className="p-8">
      <div className="mb-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-300">
          <Crown className="h-3.5 w-3.5 text-amber-400" />
          Guest Intelligence
        </div>
        <h2 className="text-3xl font-bold text-white mb-2">Customer Directory</h2>
        <p className="text-slate-400">Track guest value, repeat visits, dues, and last dining activity</p>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl p-6 shadow-xl mb-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone, or email..."
            className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-lg p-3.5 pl-12 text-sm outline-none transition-all"
          />
        </div>
      </div>

      {/* Customer Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-gradient-to-br from-amber-600 to-amber-700 rounded-xl p-6 shadow-xl text-white">
          <div className="flex items-center justify-between mb-2">
            <p className="text-amber-100 text-sm">Total Customers</p>
            <User className="w-5 h-5 text-amber-200" />
          </div>
          <p className="text-3xl font-bold">{customers.length}</p>
        </div>

        <div className="bg-gradient-to-br from-slate-700 to-slate-800 rounded-xl p-6 shadow-xl text-white">
          <div className="flex items-center justify-between mb-2">
            <p className="text-slate-300 text-sm">Total Invoices</p>
            <ReceiptText className="w-5 h-5 text-slate-400" />
          </div>
          <p className="text-3xl font-bold">{invoices.length}</p>
        </div>

        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-6 shadow-xl text-white">
          <div className="flex items-center justify-between mb-2">
            <p className="text-green-100 text-sm">Total Revenue</p>
            <WalletCards className="w-5 h-5 text-green-200" />
          </div>
          <p className="text-3xl font-bold">{formatCurrency(totalRevenue)}</p>
        </div>

        <div className="bg-gradient-to-br from-red-600 to-red-700 rounded-xl p-6 shadow-xl text-white">
          <div className="flex items-center justify-between mb-2">
            <p className="text-red-100 text-sm">Customer Dues</p>
            <Phone className="w-5 h-5 text-red-200" />
          </div>
          <p className="text-3xl font-bold">{formatCurrency(totalDue)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-8">
        {customerLeaderboard.map(({ customer, stats }, index) => (
          <div key={customer.id} className="bg-white rounded-xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-amber-100 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">Top Guest #{index + 1}</p>
                  <p className="font-bold text-slate-900">{customer.name}</p>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {stats.totalVisits} visits
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900">{formatCurrency(stats.totalSpent)}</p>
            <p className="mt-1 text-sm text-slate-500">
              Avg bill {formatCurrency(stats.averageBill)}
            </p>
          </div>
        ))}
      </div>

      {/* Customer Table */}
      <div className="bg-white rounded-xl p-6 shadow-xl">
        <h3 className="font-semibold text-slate-800 mb-6">
          All Customers ({filteredCustomers.length})
        </h3>

        {loadingCustomers ? (
          <div className="text-center py-12 text-slate-400">
            Loading customers from Firebase...
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            {searchQuery ? 'No customers found matching your search' : 'No customers yet. Create your first invoice to add a customer.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Customer ID</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Name</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Phone</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Email</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Total Visits</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Avg Bill</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Due</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm">Last Visit</th>
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((customer, index) => {
                  const stats = getCustomerStats(customer);
                  return (
                    <tr
                      key={customer.id}
                      className={index % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}
                    >
                      <td className="py-4 text-slate-600 font-mono text-sm">
                        #{customer.id.slice(0, 8)}
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                            <User className="w-5 h-5 text-amber-700" />
                          </div>
                          <div>
                            <p className="font-medium text-slate-800">{customer.name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Phone className="w-4 h-4 text-slate-400" />
                          <span>{customer.phone}</span>
                        </div>
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Mail className="w-4 h-4 text-slate-400" />
                          <span className="text-sm">{customer.email || 'N/A'}</span>
                        </div>
                      </td>
                      <td className="py-4 text-right">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-amber-100 text-amber-800">
                          {stats.totalVisits} {stats.totalVisits === 1 ? 'visit' : 'visits'}
                        </span>
                      </td>
                      <td className="py-4 text-right font-semibold text-slate-800">
                        {formatCurrency(stats.averageBill)}
                      </td>
                      <td className="py-4 text-right font-semibold text-red-700">
                        {formatCurrency(stats.totalDue)}
                      </td>
                      <td className="py-4 text-sm text-slate-600">
                        {stats.lastInvoice ? formatDateTime(stats.lastInvoice.date) : 'No visits yet'}
                      </td>
                      <td className="py-4 text-right font-semibold text-slate-800">
                        {formatCurrency(stats.totalSpent)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
