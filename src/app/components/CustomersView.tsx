import { useState, useEffect } from 'react';
import { Search, Phone, Mail, User } from 'lucide-react';
import { toast } from 'sonner';
import { subscribeToCustomers, subscribeToInvoices } from '../hotelData';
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

  // Calculate total visits for a customer
  const getCustomerStats = (customerId: string) => {
    const customerInvoices = invoices.filter(inv => inv.customer.id === customerId);
    const totalVisits = customerInvoices.length;
    const totalSpent = customerInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
    return { totalVisits, totalSpent };
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.phone.includes(searchQuery) ||
    customer.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-white mb-2">Customer Directory</h2>
        <p className="text-slate-400">View and manage your customer records</p>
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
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
            <Phone className="w-5 h-5 text-slate-400" />
          </div>
          <p className="text-3xl font-bold">{invoices.length}</p>
        </div>

        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-6 shadow-xl text-white">
          <div className="flex items-center justify-between mb-2">
            <p className="text-green-100 text-sm">Total Revenue</p>
            <Mail className="w-5 h-5 text-green-200" />
          </div>
          <p className="text-3xl font-bold">
            ₹{invoices.reduce((sum, inv) => sum + inv.grandTotal, 0).toLocaleString()}
          </p>
        </div>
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
                  <th className="pb-3 font-semibold text-slate-700 text-sm text-right">Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((customer, index) => {
                  const stats = getCustomerStats(customer.id);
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
                        ₹{stats.totalSpent.toLocaleString()}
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
