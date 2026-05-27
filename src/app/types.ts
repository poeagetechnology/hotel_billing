export interface Customer {
  id: string;
  phone: string;
  name: string;
  email: string;
  address?: string;
  gstin?: string;
}

export interface Item {
  id: string;
  name: string;
  category: string;
  price: number;
  available: boolean;
}

export interface BillItem {
  id: string;
  itemId: string;
  name: string;
  quantity: number;
  price: number;
  discount: number;
  total: number;
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank-transfer' | 'wallet' | 'mixed';

export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

export type OrderType = 'dine-in' | 'takeaway' | 'delivery' | 'catering';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: string;
  customer: Customer;
  items: BillItem[];
  subtotal: number;
  lineDiscountTotal?: number;
  invoiceDiscount?: number;
  taxableAmount?: number;
  tax: number;
  roundOff?: number;
  grandTotal: number;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  amountPaid?: number;
  balanceDue?: number;
  orderType?: OrderType;
  tableNumber?: string;
  cashierName?: string;
  serverName?: string;
  notes?: string;
}
