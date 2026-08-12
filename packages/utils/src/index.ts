export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function formatCurrency(amount: number | string, currency = 'INR'): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(d);
}

export function formatDateTime(date: Date | string): string {
  return formatDate(date, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generateBookingNumber(): string {
  const prefix = 'BK';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

export function generateInvoiceNumber(): string {
  const prefix = 'INV';
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${year}-${random}`;
}

export function generatePaymentNumber(): string {
  const prefix = 'PAY';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

export function generateLeadNumber(): string {
  const prefix = 'LD';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

/** Booking Concierge lead numbers (distinct from venue CRM `LD-` leads). */
export function generateConciergeLeadNumber(): string {
  const prefix = 'CL';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

export function calculateGST(
  amount: number,
  gstPercent = 18,
  isInterState = false,
): { cgst: number; sgst: number; igst: number; total: number } {
  const taxAmount = (amount * gstPercent) / 100;
  if (isInterState) {
    return { cgst: 0, sgst: 0, igst: taxAmount, total: amount + taxAmount };
  }
  const half = taxAmount / 2;
  return { cgst: half, sgst: half, igst: 0, total: amount + taxAmount };
}

export function calculateCommission(amount: number, percent = 12): number {
  return Math.round((amount * percent) / 100);
}

export function paginate<T>(
  items: T[],
  page: number,
  limit: number,
): { data: T[]; meta: { total: number; page: number; limit: number; totalPages: number; hasNext: boolean; hasPrev: boolean } } {
  const total = items.length;
  const totalPages = Math.ceil(total / limit);
  const start = (page - 1) * limit;
  const data = items.slice(start, start + limit);
  return {
    data,
    meta: {
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

export function getPaginationParams(query: {
  page?: string | number;
  limit?: string | number;
  sortBy?: string;
  sortOrder?: string;
}) {
  const page = Math.max(1, parseInt(String(query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit || '20'), 10)));
  const sortBy = query.sortBy || 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
  return { page, limit, sortBy, sortOrder, skip: (page - 1) * limit };
}

export function omit<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: K[],
): Omit<T, K> {
  const result = { ...obj };
  for (const key of keys) {
    delete result[key];
  }
  return result;
}

export function pick<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: K[],
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    if (key in obj) result[key] = obj[key];
  }
  return result;
}

export const INDIAN_CITIES = [
  { name: 'Bangalore', state: 'Karnataka', slug: 'bangalore' },
  { name: 'Hyderabad', state: 'Telangana', slug: 'hyderabad' },
  { name: 'Delhi', state: 'Delhi', slug: 'delhi' },
  { name: 'Mumbai', state: 'Maharashtra', slug: 'mumbai' },
  { name: 'Chennai', state: 'Tamil Nadu', slug: 'chennai' },
  { name: 'Pune', state: 'Maharashtra', slug: 'pune' },
  { name: 'Kolkata', state: 'West Bengal', slug: 'kolkata' },
  { name: 'Ahmedabad', state: 'Gujarat', slug: 'ahmedabad' },
  { name: 'Jaipur', state: 'Rajasthan', slug: 'jaipur' },
  { name: 'Lucknow', state: 'Uttar Pradesh', slug: 'lucknow' },
];

export const VENUE_NAMES = [
  'Royal Orchid Banquet',
  'Emerald Palace',
  'The Grand Convention',
  'Skyline Lawns',
  'Elite Celebration Hall',
  'Golden Terrace',
  'Pearl Garden Resort',
  'Crystal Ballroom',
  'Heritage Banquet',
  'Sunset Vista Lawn',
  'Imperial Events Centre',
  'Lotus Pavilion',
  'Regal Manor',
  'Silver Oak Convention',
  'Paradise Gardens',
];

export const CUSTOMER_NAMES = [
  { firstName: 'Rahul', lastName: 'Sharma' },
  { firstName: 'Ananya', lastName: 'Gupta' },
  { firstName: 'Rohan', lastName: 'Verma' },
  { firstName: 'Priya', lastName: 'Singh' },
  { firstName: 'Arjun', lastName: 'Patel' },
  { firstName: 'Kavya', lastName: 'Reddy' },
  { firstName: 'Vikram', lastName: 'Malhotra' },
  { firstName: 'Sneha', lastName: 'Iyer' },
  { firstName: 'Aditya', lastName: 'Joshi' },
  { firstName: 'Meera', lastName: 'Nair' },
];

// Verified working Unsplash photo IDs for venue/event imagery
export const VENUE_IMAGE_IDS = [
  '1464366400600-7168b8af9bc3',
  '1519741497674-611481863552',
  '1478146896981-b80fe463b330',
  '1522673607200-164d1b6ce486',
  '1465495976277-4387d4b0b4c6',
  '1583939003579-730e3918a45a',
  '1606216794074-735e91aa2c92',
  '1566073771259-6a8506099945',
  '1571896349842-33c89424de2d',
  '1414235077428-338989a2e8c0',
  '1511795409834-ef04bbd61622',
  '1492684223066-81342ee5ff30',
  '1511285560929-80b456fea0bc',
  '1470229722913-7c0e2dbbafd3',
  '1501281668745-f7f57925c3b4',
  '1555939594-58d7cb561ad1',
  '1564507592333-c60657eea523',
  '1582719478250-c89cae4dc85b',
];

export const BLOG_IMAGE_IDS = [
  '1464366400600-7168b8af9bc3',
  '1511795409834-ef04bbd61622',
  '1522673607200-164d1b6ce486',
  '1583939003579-730e3918a45a',
  '1555939594-58d7cb561ad1',
];

export function getVenueImageUrl(index: number, width = 1200, height = 800): string {
  const id = VENUE_IMAGE_IDS[Math.abs(index) % VENUE_IMAGE_IDS.length]!;
  return `https://images.unsplash.com/photo-${id}?ixlib=rb-4.0.3&auto=format&fit=crop&w=${width}&h=${height}&q=80`;
}

export function getBlogImageUrl(index: number, width = 1200, height = 600): string {
  const id = BLOG_IMAGE_IDS[Math.abs(index) % BLOG_IMAGE_IDS.length]!;
  return `https://images.unsplash.com/photo-${id}?ixlib=rb-4.0.3&auto=format&fit=crop&w=${width}&h=${height}&q=80`;
}

export function getPicsumImageUrl(seed: string, width = 1200, height = 800): string {
  return `https://picsum.photos/seed/${encodeURIComponent(seed)}/${width}/${height}`;
}

export * from './rbac';
export * from './notification-links';

