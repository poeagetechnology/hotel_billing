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
import type { BillItem, Customer, Invoice, Item } from './types';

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
  };
}

function invoiceFromDoc(snapshot: QueryDocumentSnapshot): Invoice {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    invoiceNumber: String(data.invoiceNumber ?? ''),
    date: String(data.date ?? ''),
    customer: data.customer as Customer,
    items: (data.items ?? []) as BillItem[],
    subtotal: Number(data.subtotal ?? 0),
    tax: Number(data.tax ?? 0),
    grandTotal: Number(data.grandTotal ?? 0),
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
