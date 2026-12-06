export type Category = {
  slug: string;
  name: string;
  tagline?: string;
  icon?: string;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  description: string;
  specs: Record<string, string>;
  price: number;
  mrp: number;
  discountPercent: number;
  rating: number;
  ratingCount: number;
  stock: number;
  inStock: boolean;
  images: string[];
  trending: boolean;
  bestseller: boolean;
  isNew: boolean;
  sold: number;
  active: boolean;
  createdAt: string;
};

export type Review = {
  id: string;
  productId: string;
  userId: string | null;
  name: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  createdAt: string;
};

export type Address = {
  id: string;
  label?: string;
  fullName: string;
  mobile: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string;
};

export type User = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  photoUrl: string | null;
  provider: 'password' | 'google' | 'phone' | string;
  role: string;
  status: 'active' | 'blocked' | string;
  addresses: Address[];
  createdAt: string;
};

export type Integrations = {
  firebase: boolean;
  razorpay: boolean;
  razorpayKeyId?: string | null;
  sms: boolean;
  adminConfigured: boolean;
};

export type FirebaseWebConfig = {
  configured: boolean;
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
};

export type StoreConfig = {
  brand: {
    name: string;
    tagline: string;
    copyright: string;
    owner: string;
    supportEmail: string;
    supportPhone: string;
  };
  integrations: Integrations;
  firebase: FirebaseWebConfig;
  shipping: { freeAbove: number; fee: number };
  paymentMethods: ('cod' | 'razorpay')[];
};

export type CartLine = { productId: string; qty: number };

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type OrderItem = {
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  price: number;
  mrp: number;
  qty: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  userId: string;
  items: OrderItem[];
  pricing: { subtotal: number; discount: number; shipping: number; total: number };
  coupon: { code: string; discount: number } | null;
  payment: { method: 'cod' | 'razorpay'; status: string };
  status: OrderStatus;
  timeline: { status: string; at: string; note?: string }[];
  customer: {
    fullName: string;
    mobile: string;
    email: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    landmark?: string;
    notes?: string;
  };
  createdAt: string;
  updatedAt: string;
};

export type Coupon = {
  code: string;
  description: string;
  minSubtotal: number;
  type: 'percent' | 'flat';
  value: number;
};

export type ProductListResponse = {
  items: Product[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  sort: string;
  facets: {
    categories: { slug: string; name: string; count: number }[];
    brands: string[];
    priceRange: { min: number; max: number };
  };
};

export type AdminStats = {
  totals: {
    products: number;
    activeProducts: number;
    orders: number;
    customers: number;
    sales: number;
    pendingOrders: number;
    shippedOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    subscribers: number;
    openMessages: number;
    couponRedemptions: number;
  };
  last7Days: { date: string; label: string; orders: number; sales: number }[];
  topProducts: { productId: string; name: string; qty: number; revenue: number }[];
  lowStock: { id: string; name: string; stock: number; slug: string }[];
  statusLabels: Record<string, string>;
  recentOrders: Order[];
};

export type AdminCustomer = User & { orderCount: number; spent: number; lastOrderAt: string | null };
