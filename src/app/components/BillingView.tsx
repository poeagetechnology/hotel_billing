import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  Minus,
  NotebookPen,
  Plus,
  ReceiptText,
  Search,
  ShoppingCart,
  Trash2,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { GST_RATE, HOTEL_INFO, ITEM_CATEGORIES, ORDER_TYPE_OPTIONS, PAYMENT_METHOD_OPTIONS, PAYMENT_STATUS_OPTIONS } from '../constants';
import { addInvoice, saveCustomer, subscribeToCustomers, subscribeToItems } from '../hotelData';
import { openInvoicePdfForPrint } from '../invoicePdf';
import type { BillItem, Customer, Invoice, Item, OrderType, PaymentMethod, PaymentStatus } from '../types';

function createInvoiceNumber() {
  return `INV-${Date.now().toString().slice(-6)}`;
}

function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function calculateLineTotal(price: number, quantity: number, discount: number) {
  const baseTotal = price * quantity;
  return baseTotal - (baseTotal * discount) / 100;
}

export default function BillingView() {
  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [matchedCustomer, setMatchedCustomer] = useState(false);

  const [itemSearch, setItemSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [draftInvoiceNumber, setDraftInvoiceNumber] = useState(createInvoiceNumber);
  const [invoiceDiscount, setInvoiceDiscount] = useState(0);
  const [roundOff, setRoundOff] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [amountPaid, setAmountPaid] = useState(0);
  const [orderType, setOrderType] = useState<OrderType>('dine-in');
  const [tableNumber, setTableNumber] = useState('');
  const [cashierName, setCashierName] = useState('');
  const [serverName, setServerName] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    try {
      return subscribeToItems(
        (nextItems) => {
          setItems(nextItems);
          setLoadingItems(false);
        },
        (error) => {
          console.error(error);
          toast.error('Unable to load menu items from Firebase');
          setLoadingItems(false);
        }
      );
    } catch (error) {
      toast.error((error as Error).message);
      setLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    try {
      return subscribeToCustomers(
        (nextCustomers) => setCustomers(nextCustomers),
        (error) => {
          console.error(error);
          toast.error('Unable to load customers from Firebase');
        }
      );
    } catch (error) {
      toast.error((error as Error).message);
    }
  }, []);

  useEffect(() => {
    const normalizedPhone = phone.trim();

    if (normalizedPhone.length >= 10) {
      const found = customers.find(c => c.phone === normalizedPhone);

      if (found) {
        setCustomerName(found.name);
        setEmail(found.email);
        setMatchedCustomer(true);
      } else {
        setMatchedCustomer(false);
      }
    } else {
      setMatchedCustomer(false);
    }
  }, [customers, phone]);

  const availableItems = useMemo(
    () => items.filter(item => item.available),
    [items]
  );

  const filteredItems = useMemo(() => {
    const query = itemSearch.trim().toLowerCase();

    return availableItems.filter(item => {
      const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, availableItems, itemSearch]);

  const subtotal = useMemo(
    () => billItems.reduce((sum, item) => sum + item.total, 0),
    [billItems]
  );
  const lineDiscountTotal = useMemo(
    () => billItems.reduce((sum, item) => sum + Math.max((item.price * item.quantity) - item.total, 0), 0),
    [billItems]
  );
  const invoiceDiscountAmount = Math.min(Math.max(invoiceDiscount || 0, 0), subtotal);
  const taxableAmount = Math.max(subtotal - invoiceDiscountAmount, 0);
  const tax = taxableAmount * GST_RATE;
  const grandTotal = Math.max(taxableAmount + tax + (roundOff || 0), 0);
  const effectiveAmountPaid =
    paymentStatus === 'paid'
      ? grandTotal
      : paymentStatus === 'unpaid'
        ? 0
        : Math.min(Math.max(amountPaid || 0, 0), grandTotal);
  const balanceDue = Math.max(grandTotal - effectiveAmountPaid, 0);
  const cartQuantity = billItems.reduce((sum, item) => sum + item.quantity, 0);

  const addItemToBill = (item: Item) => {
    setBillItems(currentItems => {
      const existingItem = currentItems.find(line => line.itemId === item.id && line.discount === 0);

      if (existingItem) {
        return currentItems.map(line => {
          if (line.id !== existingItem.id) {
            return line;
          }

          const quantity = line.quantity + 1;
          return {
            ...line,
            quantity,
            total: calculateLineTotal(line.price, quantity, line.discount),
          };
        });
      }

      return [
        ...currentItems,
        {
          id: `${item.id}-${Date.now()}`,
          itemId: item.id,
          name: item.name,
          quantity: 1,
          price: item.price,
          discount: 0,
          total: item.price,
        },
      ];
    });
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity <= 0) {
      setBillItems(currentItems => currentItems.filter(item => item.id !== id));
      return;
    }

    setBillItems(currentItems =>
      currentItems.map(item =>
        item.id === id
          ? {
              ...item,
              quantity,
              total: calculateLineTotal(item.price, quantity, item.discount),
            }
          : item
      )
    );
  };

  const updateDiscount = (id: string, discount: number) => {
    const boundedDiscount = Math.min(Math.max(discount || 0, 0), 100);

    setBillItems(currentItems =>
      currentItems.map(item =>
        item.id === id
          ? {
              ...item,
              discount: boundedDiscount,
              total: calculateLineTotal(item.price, item.quantity, boundedDiscount),
            }
          : item
      )
    );
  };

  const removeItem = (id: string) => {
    setBillItems(currentItems => currentItems.filter(item => item.id !== id));
  };

  const resetBill = () => {
    setPhone('');
    setCustomerName('');
    setEmail('');
    setMatchedCustomer(false);
    setBillItems([]);
    setItemSearch('');
    setActiveCategory('All');
    setDraftInvoiceNumber(createInvoiceNumber());
    setInvoiceDiscount(0);
    setRoundOff(0);
    setPaymentMethod('cash');
    setPaymentStatus('paid');
    setAmountPaid(0);
    setOrderType('dine-in');
    setTableNumber('');
    setCashierName('');
    setServerName('');
    setNotes('');
  };

  const generateInvoice = async () => {
    const normalizedPhone = phone.trim();
    const normalizedName = customerName.trim();

    if (!normalizedPhone || !normalizedName) {
      toast.error('Enter customer name and phone number before checkout');
      return;
    }

    if (billItems.length === 0) {
      toast.error('Add at least one food item to the cart');
      return;
    }

    if (paymentStatus === 'partial' && effectiveAmountPaid <= 0) {
      toast.error('Enter the amount received for a partial payment');
      return;
    }

    const confirmed = confirm(
      `Confirm invoice ${draftInvoiceNumber} for ${normalizedName}?\n\nTotal: ${formatCurrency(grandTotal)}\nPaid: ${formatCurrency(effectiveAmountPaid)}\nDue: ${formatCurrency(balanceDue)}\n\nAfter saving, the PDF invoice will open with print options.`
    );

    if (!confirmed) {
      return;
    }

    const printWindow = window.open('', '_blank');

    if (printWindow) {
      printWindow.document.write('<p style="font: 16px Arial; padding: 24px;">Preparing invoice PDF...</p>');
    }

    const customer: Customer = {
      id: normalizedPhone,
      phone: normalizedPhone,
      name: normalizedName,
      email: email.trim(),
    };

    const invoice: Omit<Invoice, 'id'> = {
      invoiceNumber: draftInvoiceNumber,
      date: new Date().toISOString(),
      customer,
      items: billItems,
      subtotal,
      lineDiscountTotal,
      invoiceDiscount: invoiceDiscountAmount,
      taxableAmount,
      tax,
      roundOff,
      grandTotal,
      paymentMethod,
      paymentStatus,
      amountPaid: effectiveAmountPaid,
      balanceDue,
      orderType,
      tableNumber: tableNumber.trim(),
      cashierName: cashierName.trim(),
      serverName: serverName.trim(),
      notes: notes.trim(),
    };

    setSavingInvoice(true);

    try {
      await saveCustomer(customer);
      const invoiceRef = await addInvoice(invoice);
      const savedInvoice: Invoice = {
        id: invoiceRef.id,
        ...invoice,
      };

      await openInvoicePdfForPrint(savedInvoice, printWindow);
      resetBill();

      toast.success(`Invoice ${invoice.invoiceNumber} saved and opened for printing`);
    } catch (error) {
      console.error(error);
      toast.error('Unable to save invoice in Firebase');
    } finally {
      setSavingInvoice(false);
    }
  };

  return (
    <div className="p-6 h-full">
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white mb-1">Smart POS Billing</h2>
          <p className="text-slate-400">Counter-ready checkout with payments, order metadata, Firebase save, and PDF invoices</p>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:min-w-[620px] 2xl:grid-cols-4">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">Invoice</p>
            <p className="font-semibold text-white">{draftInvoiceNumber}</p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">Cart Items</p>
            <p className="font-semibold text-white">{cartQuantity}</p>
          </div>
          <div className="bg-amber-700 rounded-xl px-4 py-3 text-white">
            <p className="text-xs text-amber-100">Payable</p>
            <p className="font-bold">{formatCurrency(grandTotal)}</p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl px-4 py-3">
            <p className="text-xs text-slate-400">Balance Due</p>
            <p className="font-semibold text-white">{formatCurrency(balanceDue)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_430px] gap-6">
        <div className="space-y-5 min-w-0">
          <section className="bg-white rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <UserRound className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">Customer Details</h3>
                  <p className="text-xs text-slate-500">Phone lookup auto-fills returning customers</p>
                </div>
              </div>

              {matchedCustomer && (
                <div className="flex items-center gap-1.5 text-green-700 bg-green-50 px-3 py-1.5 rounded-full text-sm font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Existing customer
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number *"
                className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 text-sm outline-none transition-all"
              />
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name *"
                className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 text-sm outline-none transition-all"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email optional"
                className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 text-sm outline-none transition-all"
              />
            </div>
          </section>

          <section className="bg-white rounded-2xl p-5 shadow-xl">
            <div className="mb-4 flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
                <NotebookPen className="w-5 h-5 text-slate-700" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Order & Service Details</h3>
                <p className="text-xs text-slate-500">Capture the details managers need in reports and audits</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              <label className="text-sm font-medium text-slate-700">
                Order Type
                <select
                  value={orderType}
                  onChange={(e) => setOrderType(e.target.value as OrderType)}
                  className="mt-1 w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 text-sm outline-none transition-all"
                >
                  {ORDER_TYPE_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Table / Token
                <input
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="e.g., T-12, Parcel-08"
                  className="mt-1 w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 text-sm outline-none transition-all"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Cashier
                <input
                  type="text"
                  value={cashierName}
                  onChange={(e) => setCashierName(e.target.value)}
                  placeholder="Cashier name"
                  className="mt-1 w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 text-sm outline-none transition-all"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Server
                <input
                  type="text"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  placeholder="Server optional"
                  className="mt-1 w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 text-sm outline-none transition-all"
                />
              </label>
            </div>
          </section>

          <section className="bg-white rounded-2xl p-5 shadow-xl">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-5">
              <div>
                <h3 className="font-semibold text-slate-900">Menu</h3>
                <p className="text-xs text-slate-500">Click a food item to add it directly to the cart</p>
              </div>

              <div className="relative w-full lg:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder="Search food items..."
                  className="w-full bg-slate-50 border border-slate-200 focus:border-amber-600 focus:ring-1 focus:ring-amber-600 rounded-xl p-3 pl-10 text-sm outline-none transition-all"
                />
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
              {['All', ...ITEM_CATEGORIES].map(category => (
                <button
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    activeCategory === category
                      ? 'bg-amber-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            {loadingItems ? (
              <div className="h-72 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mb-3" />
                Loading menu items from Firebase...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="h-72 flex flex-col items-center justify-center text-slate-400 text-center">
                <ReceiptText className="w-8 h-8 mb-3" />
                <p className="font-medium">No menu items found</p>
                <p className="text-sm">Add food items from the Menu Items page or change your search.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
                {filteredItems.map(item => (
                  <button
                    key={item.id}
                    onClick={() => addItemToBill(item)}
                    className="group text-left rounded-2xl border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 p-4 transition-all"
                  >
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div>
                        <p className="font-semibold text-slate-900 group-hover:text-amber-900">{item.name}</p>
                        <span className="inline-flex mt-2 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-200">
                          {item.category}
                        </span>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-amber-700 text-white flex items-center justify-center shrink-0">
                        <Plus className="w-4 h-4" />
                      </span>
                    </div>

                    <p className="text-xl font-bold text-slate-900">{formatCurrency(item.price)}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="bg-white rounded-2xl shadow-xl h-fit xl:sticky xl:top-6 overflow-hidden">
          <div className="bg-slate-950 text-white p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-600 flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold">Current Bill</h3>
                  <p className="text-xs text-slate-400">{HOTEL_INFO.name}</p>
                </div>
              </div>

              <button
                onClick={() => setBillItems([])}
                disabled={billItems.length === 0}
                className="text-xs text-slate-300 hover:text-white disabled:text-slate-600 disabled:cursor-not-allowed"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="p-5">
            {billItems.length === 0 ? (
              <div className="py-16 text-center text-slate-400">
                <ShoppingCart className="w-10 h-10 mx-auto mb-3" />
                <p className="font-medium">Cart is empty</p>
                <p className="text-sm">Select menu items to start billing.</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[44vh] overflow-y-auto pr-1">
                {billItems.map(item => (
                  <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">{item.name}</p>
                        <p className="text-xs text-slate-500">{formatCurrency(item.price)} each</p>
                      </div>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="text-red-500 hover:text-red-700"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-[120px_1fr] gap-3 items-end">
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1">Qty</p>
                        <div className="flex items-center rounded-lg border border-slate-200 overflow-hidden">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="w-9 h-9 flex items-center justify-center hover:bg-slate-100"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.id, parseInt(e.target.value) || 1)}
                            className="w-10 text-center text-sm outline-none"
                          />
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="w-9 h-9 flex items-center justify-center hover:bg-slate-100"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1">Discount %</p>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={item.discount}
                          onChange={(e) => updateDiscount(item.id, parseInt(e.target.value) || 0)}
                          className="w-full h-9 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                        />
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-3 mt-3 border-t border-slate-100">
                      <span className="text-xs text-slate-500">Line total</span>
                      <span className="font-bold text-slate-900">{formatCurrency(item.total)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-4 flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-amber-700" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900">Payment Controls</h4>
                  <p className="text-xs text-slate-500">Discounts, round-off, and payment follow-up</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-slate-600">
                  Bill Discount (₹)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invoiceDiscount}
                    onChange={(e) => setInvoiceDiscount(parseFloat(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600">
                  Round Off (₹)
                  <input
                    type="number"
                    step="0.01"
                    value={roundOff}
                    onChange={(e) => setRoundOff(parseFloat(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                  />
                </label>
                <label className="text-xs font-medium text-slate-600">
                  Payment Method
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                  >
                    {PAYMENT_METHOD_OPTIONS.map(option => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium text-slate-600">
                  Payment Status
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                  >
                    {PAYMENT_STATUS_OPTIONS.map(option => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              {paymentStatus === 'partial' && (
                <label className="mt-3 block text-xs font-medium text-slate-600">
                  Amount Received (₹)
                  <input
                    type="number"
                    min="0"
                    max={grandTotal}
                    step="0.01"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(parseFloat(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                  />
                </label>
              )}

              <label className="mt-3 block text-xs font-medium text-slate-600">
                Notes
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Special request, delivery reference, or payment remark"
                  className="mt-1 h-20 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600"
                />
              </label>
            </div>

            <div className="mt-5 border-t border-slate-200 pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Subtotal</span>
                <span className="font-medium text-slate-800">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Line Discounts</span>
                <span className="font-medium text-slate-800">-{formatCurrency(lineDiscountTotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Bill Discount</span>
                <span className="font-medium text-slate-800">-{formatCurrency(invoiceDiscountAmount)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Taxable Amount</span>
                <span className="font-medium text-slate-800">{formatCurrency(taxableAmount)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">GST ({GST_RATE * 100}%)</span>
                <span className="font-medium text-slate-800">{formatCurrency(tax)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Round Off</span>
                <span className="font-medium text-slate-800">{formatCurrency(roundOff || 0)}</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-200">
                <span className="font-bold text-slate-900">Grand Total</span>
                <span className="font-bold text-amber-700 text-2xl">{formatCurrency(grandTotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Amount Paid</span>
                <span className="font-semibold text-green-700">{formatCurrency(effectiveAmountPaid)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Balance Due</span>
                <span className="font-semibold text-red-700">{formatCurrency(balanceDue)}</span>
              </div>
            </div>

            <button
              onClick={generateInvoice}
              disabled={billItems.length === 0 || savingInvoice}
              className="w-full mt-5 bg-amber-700 hover:bg-amber-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-xl px-5 py-3.5 transition-colors flex items-center justify-center gap-2"
            >
              {savingInvoice ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving Invoice...
                </>
              ) : (
                <>
                  <ReceiptText className="w-4 h-4" />
                  Confirm, Save & Print PDF
                </>
              )}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
