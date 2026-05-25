export interface Customer {
  id: string;
  phone: string;
  name: string;
  email: string;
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

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: string;
  customer: Customer;
  items: BillItem[];
  subtotal: number;
  tax: number;
  grandTotal: number;
}
