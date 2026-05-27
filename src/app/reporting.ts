import { PAYMENT_METHOD_OPTIONS, ORDER_TYPE_OPTIONS } from './constants';
import type { Invoice, Item, OrderType, PaymentMethod, PaymentStatus } from './types';

export type DateRangePreset = 'today' | '7d' | '30d' | 'month' | 'all' | 'custom';

export interface ReportFilters {
  preset: DateRangePreset;
  startDate?: string;
  endDate?: string;
  paymentStatus?: PaymentStatus | 'all';
  paymentMethod?: PaymentMethod | 'all';
  orderType?: OrderType | 'all';
}

export interface ReportSummary {
  invoices: Invoice[];
  totalRevenue: number;
  netSales: number;
  taxCollected: number;
  discounts: number;
  amountPaid: number;
  balanceDue: number;
  invoiceCount: number;
  itemCount: number;
  averageBillValue: number;
  paidInvoiceCount: number;
  partialInvoiceCount: number;
  unpaidInvoiceCount: number;
  paymentBreakdown: Array<{ method: string; total: number; count: number }>;
  orderTypeBreakdown: Array<{ orderType: string; total: number; count: number }>;
  dailySales: Array<{ label: string; revenue: number; invoices: number }>;
  hourlySales: Array<{ hour: string; revenue: number; invoices: number }>;
  topItems: Array<{ name: string; quantity: number; revenue: number }>;
  categorySales: Array<{ category: string; revenue: number; quantity: number }>;
  customerValue: Array<{ customerName: string; phone: string; visits: number; revenue: number }>;
}

const paymentMethodLabels = Object.fromEntries(
  PAYMENT_METHOD_OPTIONS.map(option => [option.value, option.label])
) as Record<PaymentMethod, string>;

const orderTypeLabels = Object.fromEntries(
  ORDER_TYPE_OPTIONS.map(option => [option.value, option.label])
) as Record<OrderType, string>;

function parseDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function toDateInputValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function getPresetDateRange(preset: DateRangePreset, startDate?: string, endDate?: string) {
  const now = new Date();

  if (preset === 'all') {
    return { start: null, end: null };
  }

  if (preset === 'custom') {
    return {
      start: startDate ? startOfDay(new Date(startDate)) : null,
      end: endDate ? endOfDay(new Date(endDate)) : null,
    };
  }

  if (preset === 'today') {
    return { start: startOfDay(now), end: endOfDay(now) };
  }

  if (preset === 'month') {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: endOfDay(now),
    };
  }

  const days = preset === '7d' ? 6 : 29;
  return { start: startOfDay(addDays(now, -days)), end: endOfDay(now) };
}

export function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCompactCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  })}`;
}

export function formatDateTime(date: string) {
  const parsed = parseDate(date);

  if (!parsed) {
    return 'Invalid date';
  }

  return parsed.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function getInvoiceTaxableAmount(invoice: Invoice) {
  return invoice.taxableAmount ?? Math.max(invoice.subtotal - (invoice.invoiceDiscount ?? 0), 0);
}

export function getInvoiceDiscountTotal(invoice: Invoice) {
  const lineDiscountTotal =
    invoice.lineDiscountTotal ??
    invoice.items.reduce((sum, item) => sum + Math.max((item.price * item.quantity) - item.total, 0), 0);

  return lineDiscountTotal + (invoice.invoiceDiscount ?? 0);
}

export function getInvoiceAmountPaid(invoice: Invoice) {
  return invoice.amountPaid ?? invoice.grandTotal;
}

export function getInvoiceBalanceDue(invoice: Invoice) {
  return invoice.balanceDue ?? Math.max(invoice.grandTotal - getInvoiceAmountPaid(invoice), 0);
}

export function getInvoicePaymentStatus(invoice: Invoice): PaymentStatus {
  if (invoice.paymentStatus) {
    return invoice.paymentStatus;
  }

  return getInvoiceBalanceDue(invoice) > 0 ? 'partial' : 'paid';
}

export function getPaymentMethodLabel(method?: PaymentMethod) {
  return paymentMethodLabels[method ?? 'cash'] ?? 'Cash';
}

export function getOrderTypeLabel(orderType?: OrderType) {
  return orderTypeLabels[orderType ?? 'dine-in'] ?? 'Dine-in';
}

export function filterInvoices(invoices: Invoice[], filters: ReportFilters) {
  const { start, end } = getPresetDateRange(filters.preset, filters.startDate, filters.endDate);

  return invoices.filter(invoice => {
    const invoiceDate = parseDate(invoice.date);

    if (!invoiceDate) {
      return false;
    }

    if (start && invoiceDate < start) {
      return false;
    }

    if (end && invoiceDate > end) {
      return false;
    }

    if (filters.paymentStatus && filters.paymentStatus !== 'all' && getInvoicePaymentStatus(invoice) !== filters.paymentStatus) {
      return false;
    }

    if (filters.paymentMethod && filters.paymentMethod !== 'all' && (invoice.paymentMethod ?? 'cash') !== filters.paymentMethod) {
      return false;
    }

    if (filters.orderType && filters.orderType !== 'all' && (invoice.orderType ?? 'dine-in') !== filters.orderType) {
      return false;
    }

    return true;
  });
}

export function buildReportSummary(invoices: Invoice[], items: Item[] = [], filters: ReportFilters): ReportSummary {
  const filteredInvoices = filterInvoices(invoices, filters);
  const itemCategoryById = new Map(items.map(item => [item.id, item.category]));
  const paymentBreakdown = new Map<string, { method: string; total: number; count: number }>();
  const orderTypeBreakdown = new Map<string, { orderType: string; total: number; count: number }>();
  const dailySales = new Map<string, { label: string; revenue: number; invoices: number }>();
  const hourlySales = new Map<string, { hour: string; revenue: number; invoices: number }>();
  const topItems = new Map<string, { name: string; quantity: number; revenue: number }>();
  const categorySales = new Map<string, { category: string; revenue: number; quantity: number }>();
  const customerValue = new Map<string, { customerName: string; phone: string; visits: number; revenue: number }>();

  let totalRevenue = 0;
  let netSales = 0;
  let taxCollected = 0;
  let discounts = 0;
  let amountPaid = 0;
  let balanceDue = 0;
  let itemCount = 0;
  let paidInvoiceCount = 0;
  let partialInvoiceCount = 0;
  let unpaidInvoiceCount = 0;

  filteredInvoices.forEach(invoice => {
    const parsedDate = parseDate(invoice.date) ?? new Date();
    const revenue = invoice.grandTotal;
    const paymentMethod = invoice.paymentMethod ?? 'cash';
    const orderType = invoice.orderType ?? 'dine-in';
    const paymentStatus = getInvoicePaymentStatus(invoice);

    totalRevenue += revenue;
    netSales += getInvoiceTaxableAmount(invoice);
    taxCollected += invoice.tax;
    discounts += getInvoiceDiscountTotal(invoice);
    amountPaid += getInvoiceAmountPaid(invoice);
    balanceDue += getInvoiceBalanceDue(invoice);

    if (paymentStatus === 'paid') {
      paidInvoiceCount += 1;
    } else if (paymentStatus === 'partial') {
      partialInvoiceCount += 1;
    } else {
      unpaidInvoiceCount += 1;
    }

    const paymentKey = paymentMethod;
    const currentPayment = paymentBreakdown.get(paymentKey) ?? {
      method: getPaymentMethodLabel(paymentMethod),
      total: 0,
      count: 0,
    };
    paymentBreakdown.set(paymentKey, {
      ...currentPayment,
      total: currentPayment.total + revenue,
      count: currentPayment.count + 1,
    });

    const orderKey = orderType;
    const currentOrderType = orderTypeBreakdown.get(orderKey) ?? {
      orderType: getOrderTypeLabel(orderType),
      total: 0,
      count: 0,
    };
    orderTypeBreakdown.set(orderKey, {
      ...currentOrderType,
      total: currentOrderType.total + revenue,
      count: currentOrderType.count + 1,
    });

    const dayKey = parsedDate.toISOString().slice(0, 10);
    const currentDay = dailySales.get(dayKey) ?? {
      label: parsedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      revenue: 0,
      invoices: 0,
    };
    dailySales.set(dayKey, {
      ...currentDay,
      revenue: currentDay.revenue + revenue,
      invoices: currentDay.invoices + 1,
    });

    const hourKey = `${parsedDate.getHours().toString().padStart(2, '0')}:00`;
    const currentHour = hourlySales.get(hourKey) ?? { hour: hourKey, revenue: 0, invoices: 0 };
    hourlySales.set(hourKey, {
      ...currentHour,
      revenue: currentHour.revenue + revenue,
      invoices: currentHour.invoices + 1,
    });

    const customerKey = invoice.customer.id || invoice.customer.phone;
    const currentCustomer = customerValue.get(customerKey) ?? {
      customerName: invoice.customer.name || 'Walk-in Customer',
      phone: invoice.customer.phone,
      visits: 0,
      revenue: 0,
    };
    customerValue.set(customerKey, {
      ...currentCustomer,
      visits: currentCustomer.visits + 1,
      revenue: currentCustomer.revenue + revenue,
    });

    invoice.items.forEach(item => {
      itemCount += item.quantity;

      const currentItem = topItems.get(item.itemId) ?? {
        name: item.name,
        quantity: 0,
        revenue: 0,
      };
      topItems.set(item.itemId, {
        ...currentItem,
        quantity: currentItem.quantity + item.quantity,
        revenue: currentItem.revenue + item.total,
      });

      const category = itemCategoryById.get(item.itemId) ?? 'Uncategorized';
      const currentCategory = categorySales.get(category) ?? {
        category,
        revenue: 0,
        quantity: 0,
      };
      categorySales.set(category, {
        ...currentCategory,
        revenue: currentCategory.revenue + item.total,
        quantity: currentCategory.quantity + item.quantity,
      });
    });
  });

  return {
    invoices: filteredInvoices,
    totalRevenue,
    netSales,
    taxCollected,
    discounts,
    amountPaid,
    balanceDue,
    invoiceCount: filteredInvoices.length,
    itemCount,
    averageBillValue: filteredInvoices.length ? totalRevenue / filteredInvoices.length : 0,
    paidInvoiceCount,
    partialInvoiceCount,
    unpaidInvoiceCount,
    paymentBreakdown: Array.from(paymentBreakdown.values()).sort((a, b) => b.total - a.total),
    orderTypeBreakdown: Array.from(orderTypeBreakdown.values()).sort((a, b) => b.total - a.total),
    dailySales: Array.from(dailySales.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, value]) => value),
    hourlySales: Array.from(hourlySales.values()).sort((a, b) => a.hour.localeCompare(b.hour)),
    topItems: Array.from(topItems.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8),
    categorySales: Array.from(categorySales.values()).sort((a, b) => b.revenue - a.revenue),
    customerValue: Array.from(customerValue.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8),
  };
}

function escapeCsv(value: string | number) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function invoicesToCsv(invoices: Invoice[]) {
  const headers = [
    'Invoice',
    'Date',
    'Customer',
    'Phone',
    'Order Type',
    'Payment Method',
    'Payment Status',
    'Items',
    'Subtotal',
    'Discounts',
    'GST',
    'Grand Total',
    'Paid',
    'Balance Due',
    'Cashier',
    'Notes',
  ];

  const rows = invoices.map(invoice => [
    invoice.invoiceNumber,
    formatDateTime(invoice.date),
    invoice.customer.name,
    invoice.customer.phone,
    getOrderTypeLabel(invoice.orderType),
    getPaymentMethodLabel(invoice.paymentMethod),
    getInvoicePaymentStatus(invoice),
    invoice.items.reduce((sum, item) => sum + item.quantity, 0),
    invoice.subtotal.toFixed(2),
    getInvoiceDiscountTotal(invoice).toFixed(2),
    invoice.tax.toFixed(2),
    invoice.grandTotal.toFixed(2),
    getInvoiceAmountPaid(invoice).toFixed(2),
    getInvoiceBalanceDue(invoice).toFixed(2),
    invoice.cashierName ?? '',
    invoice.notes ?? '',
  ]);

  return [headers, ...rows].map(row => row.map(escapeCsv).join(',')).join('\n');
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}
