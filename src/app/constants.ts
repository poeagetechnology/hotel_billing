export const HOTEL_INFO = {
  name: 'Royal Dine Billing',
  systemName: 'Royal Dine POS Suite',
  tagline: 'Premium Food & Dining Services',
  appDescription: 'Restaurant Billing, Reports & Guest Management',
};

export const GST_RATE = 0.18;

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank-transfer', label: 'Bank Transfer' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'mixed', label: 'Mixed Payment' },
] as const;

export const PAYMENT_STATUS_OPTIONS = [
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'unpaid', label: 'Unpaid' },
] as const;

export const ORDER_TYPE_OPTIONS = [
  { value: 'dine-in', label: 'Dine-in' },
  { value: 'takeaway', label: 'Takeaway' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'catering', label: 'Catering' },
] as const;

export const ITEM_CATEGORIES = [
  'Starters',
  'Main Course',
  'Breads',
  'Rice & Biryani',
  'Beverages',
  'Desserts',
  'Snacks',
];
