import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type FirestoreError,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { requireDb } from './firebase';
import type { BillItem, Customer, Invoice, Item, OrderType, PaymentMethod, PaymentStatus } from './types';

const COLLECTIONS = {
  items: 'items',
  customers: 'customers',
  invoices: 'invoices',
};

function itemFromDoc(snapshot: QueryDocumentSnapshot): Item {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    name: String(data.name ?? ''),
    category: String(data.category ?? 'Main Course'),
    price: Number(data.price ?? 0),
    available: Boolean(data.available),
  };
}

function customerFromDoc(snapshot: QueryDocumentSnapshot): Customer {
  const data = snapshot.data();

  return {
    id: String(data.id ?? snapshot.id),
    phone: String(data.phone ?? snapshot.id),
    name: String(data.name ?? ''),
    email: String(data.email ?? ''),
    address: String(data.address ?? ''),
    gstin: String(data.gstin ?? ''),
  };
}

function normalizePaymentMethod(value: unknown): PaymentMethod {
  const allowed: PaymentMethod[] = ['cash', 'upi', 'card', 'bank-transfer', 'wallet', 'mixed'];
  return allowed.includes(value as PaymentMethod) ? (value as PaymentMethod) : 'cash';
}

function normalizePaymentStatus(value: unknown, balanceDue: number): PaymentStatus {
  const allowed: PaymentStatus[] = ['paid', 'partial', 'unpaid'];

  if (allowed.includes(value as PaymentStatus)) {
    return value as PaymentStatus;
  }

  return balanceDue > 0 ? 'partial' : 'paid';
}

function normalizeOrderType(value: unknown): OrderType {
  const allowed: OrderType[] = ['dine-in', 'takeaway', 'delivery', 'catering'];
  return allowed.includes(value as OrderType) ? (value as OrderType) : 'dine-in';
}

function invoiceFromDoc(snapshot: QueryDocumentSnapshot): Invoice {
  const data = snapshot.data();
  const items = (data.items ?? []) as BillItem[];
  const subtotal = Number(data.subtotal ?? 0);
  const lineDiscountTotal = Number(
    data.lineDiscountTotal ??
      items.reduce((sum, item) => sum + Math.max((item.price * item.quantity) - item.total, 0), 0)
  );
  const invoiceDiscount = Number(data.invoiceDiscount ?? 0);
  const taxableAmount = Number(data.taxableAmount ?? Math.max(subtotal - invoiceDiscount, 0));
  const tax = Number(data.tax ?? 0);
  const roundOff = Number(data.roundOff ?? 0);
  const grandTotal = Number(data.grandTotal ?? taxableAmount + tax + roundOff);
  const amountPaid = Number(data.amountPaid ?? grandTotal);
  const balanceDue = Number(data.balanceDue ?? Math.max(grandTotal - amountPaid, 0));

  return {
    id: snapshot.id,
    invoiceNumber: String(data.invoiceNumber ?? ''),
    date: String(data.date ?? ''),
    customer: data.customer as Customer,
    items,
    subtotal,
    lineDiscountTotal,
    invoiceDiscount,
    taxableAmount,
    tax,
    roundOff,
    grandTotal,
    paymentMethod: normalizePaymentMethod(data.paymentMethod),
    paymentStatus: normalizePaymentStatus(data.paymentStatus, balanceDue),
    amountPaid,
    balanceDue,
    orderType: normalizeOrderType(data.orderType),
    tableNumber: String(data.tableNumber ?? ''),
    cashierName: String(data.cashierName ?? ''),
    serverName: String(data.serverName ?? ''),
    notes: String(data.notes ?? ''),
  };
}

export function subscribeToItems(
  onNext: (items: Item[]) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  const db = requireDb();
  const itemsQuery = query(collection(db, COLLECTIONS.items), orderBy('name'));

  return onSnapshot(
    itemsQuery,
    (snapshot) => onNext(snapshot.docs.map(itemFromDoc)),
    onError
  );
}

export function subscribeToCustomers(
  onNext: (customers: Customer[]) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  const db = requireDb();
  const customersQuery = query(collection(db, COLLECTIONS.customers), orderBy('name'));

  return onSnapshot(
    customersQuery,
    (snapshot) => onNext(snapshot.docs.map(customerFromDoc)),
    onError
  );
}

export function subscribeToInvoices(
  onNext: (invoices: Invoice[]) => void,
  onError: (error: FirestoreError) => void
): Unsubscribe {
  const db = requireDb();
  const invoicesQuery = query(collection(db, COLLECTIONS.invoices), orderBy('date', 'desc'));

  return onSnapshot(
    invoicesQuery,
    (snapshot) => onNext(snapshot.docs.map(invoiceFromDoc)),
    onError
  );
}

export async function addItem(item: Omit<Item, 'id'>) {
  const db = requireDb();

  return addDoc(collection(db, COLLECTIONS.items), {
    ...item,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateItem(id: string, item: Omit<Item, 'id'>) {
  const db = requireDb();

  return updateDoc(doc(db, COLLECTIONS.items, id), {
    ...item,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteItem(id: string) {
  const db = requireDb();

  return deleteDoc(doc(db, COLLECTIONS.items, id));
}

export async function saveCustomer(customer: Customer) {
  const db = requireDb();
  const customerId = customer.phone;

  return setDoc(
    doc(db, COLLECTIONS.customers, customerId),
    {
      ...customer,
      id: customerId,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function addInvoice(invoice: Omit<Invoice, 'id'>) {
  const db = requireDb();

  return addDoc(collection(db, COLLECTIONS.invoices), {
    ...invoice,
    createdAt: serverTimestamp(),
  });
}
