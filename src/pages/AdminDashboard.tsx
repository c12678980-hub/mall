import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';

/* ------------------------------------------------------------------ types */

type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  description: string;
  price: number;
  mrp: number;
  discountPercent: number;
  stock: number;
  inStock: boolean;
  images: string[];
  trending: boolean;
  bestseller: boolean;
  active: boolean;
  sold: number;
  createdAt: string;
};

type Category = { slug: string; name: string };

type OrderItem = { productId: string; name: string; price: number; qty: number; image?: string };

type Order = {
  id: string;
  orderNumber: string;
  items: OrderItem[];
  pricing: { subtotal: number; discount: number; shipping: number; total: number };
  payment: { method: string; status: string };
  status: string;
  timeline: { status: string; at: string; note?: string }[];
  customer: { fullName: string; email: string; mobile: string; city: string; state: string; pincode: string; address: string };
  createdAt: string;
};

type Customer = {
  id: string;
  name: string;
  email: string;
  mobile?: string;
  status: string;
  orderCount: number;
  spent: number;
  lastOrderAt: string | null;
  createdAt: string;
};

type Message = {
  id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  status?: string;
  createdAt: string;
};

type Stats = {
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
  };
  last7Days: { date: string; label: string; orders: number; sales: number }[];
  topProducts: { productId: string; name: string; qty: number; revenue: number }[];
  lowStock: { id: string; name: string; stock: number; slug: string }[];
  statusLabels: Record<string, string>;
  recentOrders: Order[];
};

type Tab = 'overview' | 'products' | 'orders' | 'customers' | 'messages';

const TABS: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'messages', label: 'Messages', icon: Mail },
];

const money = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;
const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const STATUS_TONE: Record<string, string> = {
  placed: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
  confirmed: 'bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300',
  packed: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-300',
  shipped: 'bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-300',
  out_for_delivery: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-400/15 dark:text-cyan-300',
  delivered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
  cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-300',
};

/* ------------------------------------------------------------ empty form */

const EMPTY_FORM = {
  name: '',
  category: '',
  price: '',
  mrp: '',
  stock: '',
  description: '',
  images: '',
  trending: false,
  bestseller: false,
  active: true,
};

type ProductForm = typeof EMPTY_FORM;

/* -------------------------------------------------------------- component */

export default function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();

  const [tab, setTab] = useState<Tab>('overview');
  const [adminName, setAdminName] = useState('jitendra');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const [stats, setStats] = useState<Stats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);

  const [productQuery, setProductQuery] = useState('');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const signOut = useCallback(() => {
    api.post('/admin/logout').catch(() => undefined);
    sessionStorage.removeItem('js_admin_ok');
    navigate('/admin/login', { replace: true });
  }, [navigate]);

  const handleFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        sessionStorage.removeItem('js_admin_ok');
        toast.error('Your admin session expired. Please sign in again.');
        navigate('/admin/login', { replace: true });
        return;
      }
      toast.error(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    },
    [navigate, toast],
  );

  /* ---- loaders ---- */

  const loadStats = useCallback(async () => {
    const data = await api.get<Stats>('/admin/stats');
    setStats(data);
  }, []);

  const loadProducts = useCallback(async () => {
    const data = await api.get<{ products: Product[]; categories: Category[] }>('/admin/products');
    setProducts(data.products || []);
    setCategories(data.categories || []);
  }, []);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (orderStatus !== 'all') params.set('status', orderStatus);
    if (orderQuery.trim()) params.set('search', orderQuery.trim());
    const qs = params.toString();
    const data = await api.get<{ orders: Order[]; statuses: string[] }>(`/admin/orders${qs ? `?${qs}` : ''}`);
    setOrders(data.orders || []);
    setStatuses(data.statuses || []);
  }, [orderStatus, orderQuery]);

  const loadCustomers = useCallback(async () => {
    const data = await api.get<{ customers: Customer[] }>('/admin/customers');
    setCustomers(data.customers || []);
  }, []);

  const loadMessages = useCallback(async () => {
    const data = await api.get<{ messages: Message[] }>('/admin/messages');
    setMessages(data.messages || []);
  }, []);

  /* ---- session bootstrap ---- */

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await api.get<{ admin: { username: string } }>('/admin/me');
        if (cancelled) return;
        setAdminName(me.admin.username);
        await loadStats();
        if (!cancelled) setReady(true);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          sessionStorage.removeItem('js_admin_ok');
          navigate('/admin/login', { replace: true });
          return;
        }
        setReady(true);
        handleFailure(err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handleFailure, loadStats, navigate]);

  /* ---- per-tab loading ---- */

  useEffect(() => {
    if (!ready) return;
    setBusy(true);
    const run =
      tab === 'overview'
        ? loadStats()
        : tab === 'products'
          ? loadProducts()
          : tab === 'orders'
            ? loadOrders()
            : tab === 'customers'
              ? loadCustomers()
              : loadMessages();
    run
      .catch(handleFailure)
      .finally(() => setBusy(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, ready, orderStatus, orderQuery]);

  async function refresh() {
    setBusy(true);
    try {
      if (tab === 'overview') await loadStats();
      else if (tab === 'products') await loadProducts();
      else if (tab === 'orders') await loadOrders();
      else if (tab === 'customers') await loadCustomers();
      else await loadMessages();
      toast.success('Dashboard refreshed');
    } catch (err) {
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  /* ---- product editor ---- */

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, category: categories[0]?.slug || '' });
    setFormError('');
    setEditorOpen(true);
  }

  function openEdit(product: Product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      mrp: String(product.mrp),
      stock: String(product.stock),
      description: product.description,
      images: (product.images || []).join('\n'),
      trending: product.trending,
      bestseller: product.bestseller,
      active: product.active,
    });
    setFormError('');
    setEditorOpen(true);
  }

  async function saveProduct(event: React.FormEvent) {
    event.preventDefault();
    setFormError('');
    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price),
      mrp: Number(form.mrp || form.price),
      stock: Number(form.stock || 0),
      description: form.description.trim(),
      images: form.images
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      trending: form.trending,
      bestseller: form.bestseller,
      active: form.active,
    };
    if (payload.name.length < 3) return setFormError('Product name must be at least 3 characters.');
    if (!payload.category) return setFormError('Choose a category.');
    if (!Number.isFinite(payload.price) || payload.price <= 0) return setFormError('Selling price must be greater than 0.');
    if (payload.mrp < payload.price) return setFormError('MRP cannot be lower than the selling price.');
    if (payload.description.length < 20) return setFormError('Description must be at least 20 characters.');

    setBusy(true);
    try {
      if (editingId) {
        await api.put(`/admin/products/${editingId}`, payload);
        toast.success('Product updated');
      } else {
        await api.post('/admin/products', payload);
        toast.success('Product added');
      }
      setEditorOpen(false);
      await loadProducts();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save the product.');
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(product: Product) {
    if (!window.confirm(`Remove “${product.name}” from the storefront?`)) return;
    setBusy(true);
    try {
      await api.del(`/admin/products/${product.id}`);
      toast.success('Product archived');
      await loadProducts();
    } catch (err) {
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  async function setOrderStatus(order: Order, status: string) {
    setBusy(true);
    try {
      await api.patch(`/admin/orders/${order.id}/status`, { status });
      toast.success(`${order.orderNumber} → ${stats?.statusLabels?.[status] || status}`);
      await loadOrders();
    } catch (err) {
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  async function toggleCustomer(customer: Customer) {
    const next = customer.status === 'blocked' ? 'active' : 'blocked';
    setBusy(true);
    try {
      await api.patch(`/admin/customers/${customer.id}/status`, { status: next });
      toast.success(next === 'blocked' ? 'Customer blocked' : 'Customer reactivated');
      await loadCustomers();
    } catch (err) {
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  const visibleProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.category} ${p.brand}`.toLowerCase().includes(q));
  }, [products, productQuery]);

  const maxDaySales = useMemo(
    () => Math.max(1, ...(stats?.last7Days || []).map((d) => d.sales)),
    [stats],
  );

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-navy-950 text-navy-200">
        <p className="animate-pulse text-sm font-semibold">Loading administrator dashboard…</p>
      </div>
    );
  }

  const totals = stats?.totals;

  return (
    <div className="min-h-screen bg-slate-100 text-navy-900 dark:bg-navy-950 dark:text-white">
      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-navy-900/10 bg-white/90 backdrop-blur dark:border-white/10 dark:bg-navy-950/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-900 text-gold-300 dark:bg-white/10">
            <LayoutDashboard size={17} />
          </span>
          <div className="mr-auto">
            <p className="text-sm font-extrabold leading-tight">Admin dashboard</p>
            <p className="text-[11px] text-navy-500 dark:text-navy-300">JITENDRA STORE · signed in as {adminName}</p>
          </div>
          <button onClick={refresh} disabled={busy} className="btn btn-ghost gap-2 px-3 py-2 text-xs disabled:opacity-60">
            <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={signOut} className="btn btn-dark gap-2 px-3 py-2 text-xs">
            <LogOut size={14} /> Logout
          </button>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 sm:px-5">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                tab === id
                  ? 'bg-navy-900 text-white dark:bg-gold-400 dark:text-navy-950'
                  : 'text-navy-600 hover:bg-navy-900/5 dark:text-navy-300 dark:hover:bg-white/10'
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* ---------------- overview ---------------- */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: 'Total sales', value: money(totals?.sales || 0), icon: IndianRupee, tone: 'text-emerald-600' },
                { label: 'Orders', value: String(totals?.orders || 0), icon: ShoppingBag, tone: 'text-sky-600' },
                { label: 'Products', value: `${totals?.activeProducts || 0}/${totals?.products || 0}`, icon: Package, tone: 'text-violet-600' },
                { label: 'Customers', value: String(totals?.customers || 0), icon: Users, tone: 'text-amber-600' },
              ].map(({ label, value, icon: Icon, tone }) => (
                <div key={label} className="rounded-2xl border border-navy-900/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-navy-500 dark:text-navy-300">{label}</p>
                    <Icon size={15} className={tone} />
                  </div>
                  <p className="mt-2 text-2xl font-black">{value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: 'Pending', value: totals?.pendingOrders || 0, tone: 'text-amber-600' },
                { label: 'In transit', value: totals?.shippedOrders || 0, tone: 'text-sky-600' },
                { label: 'Delivered', value: totals?.completedOrders || 0, tone: 'text-emerald-600' },
                { label: 'Cancelled', value: totals?.cancelledOrders || 0, tone: 'text-rose-600' },
              ].map(({ label, value, tone }) => (
                <div key={label} className="rounded-2xl border border-navy-900/10 bg-white p-4 dark:border-white/10 dark:bg-white/5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-navy-500 dark:text-navy-300">{label}</p>
                  <p className={`mt-1 text-xl font-black ${tone}`}>{value}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <section className="rounded-2xl border border-navy-900/10 bg-white p-5 dark:border-white/10 dark:bg-white/5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">Sales · last 7 days</h2>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-navy-400">₹ per day</span>
                </div>
                <div className="mt-5 flex h-40 items-end gap-2">
                  {(stats?.last7Days || []).map((day) => (
                    <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
                      <span className="text-[10px] font-bold text-navy-500 dark:text-navy-300">{day.sales ? money(day.sales) : '₹0'}</span>
                      <div
                        className="w-full rounded-t-lg bg-gradient-to-t from-navy-900 to-sky-500 dark:from-gold-500 dark:to-gold-300"
                        style={{ height: `${Math.max(4, (day.sales / maxDaySales) * 100)}%` }}
                        title={`${day.orders} orders`}
                      />
                      <span className="text-[10px] font-semibold text-navy-400">{day.label}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-navy-900/10 bg-white p-5 dark:border-white/10 dark:bg-white/5">
                <h2 className="text-sm font-extrabold">Top products</h2>
                {(stats?.topProducts || []).length === 0 ? (
                  <p className="mt-3 text-xs text-navy-500 dark:text-navy-300">No sales recorded yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {stats?.topProducts.map((item, index) => (
                      <li key={item.productId} className="flex items-center gap-3 text-xs">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-navy-900/5 text-[10px] font-bold dark:bg-white/10">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-semibold">{item.name}</span>
                        <span className="shrink-0 font-bold text-emerald-600">{item.qty} sold</span>
                      </li>
                    ))}
                  </ul>
                )}

                <h2 className="mt-6 flex items-center gap-2 text-sm font-extrabold">
                  <AlertTriangle size={14} className="text-amber-500" /> Low stock
                </h2>
                {(stats?.lowStock || []).length === 0 ? (
                  <p className="mt-3 flex items-center gap-2 text-xs text-emerald-600">
                    <CheckCircle2 size={13} /> All products are well stocked.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-1.5">
                    {stats?.lowStock.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 flex-1 truncate">{item.name}</span>
                        <span className={`shrink-0 font-bold ${item.stock <= 3 ? 'text-rose-600' : 'text-amber-600'}`}>{item.stock} left</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <section className="overflow-hidden rounded-2xl border border-navy-900/10 bg-white dark:border-white/10 dark:bg-white/5">
              <h2 className="border-b border-navy-900/10 px-5 py-3 text-sm font-extrabold dark:border-white/10">Recent orders</h2>
              {(stats?.recentOrders || []).length === 0 ? (
                <p className="px-5 py-6 text-xs text-navy-500 dark:text-navy-300">No orders yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="bg-navy-900/[0.03] text-[10px] uppercase tracking-wider text-navy-500 dark:bg-white/5 dark:text-navy-300">
                      <tr>
                        <th className="px-5 py-2 font-bold">Order</th>
                        <th className="px-3 py-2 font-bold">Customer</th>
                        <th className="px-3 py-2 font-bold">Total</th>
                        <th className="px-3 py-2 font-bold">Payment</th>
                        <th className="px-5 py-2 font-bold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats?.recentOrders.map((order) => (
                        <tr key={order.id} className="border-t border-navy-900/5 dark:border-white/5">
                          <td className="px-5 py-2.5 font-bold">{order.orderNumber}</td>
                          <td className="px-3 py-2.5">{order.customer.fullName}</td>
                          <td className="px-3 py-2.5 font-bold">{money(order.pricing.total)}</td>
                          <td className="px-3 py-2.5 uppercase">{order.payment.method} · {order.payment.status}</td>
                          <td className="px-5 py-2.5">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_TONE[order.status] || ''}`}>
                              {stats?.statusLabels?.[order.status] || order.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ---------------- products ---------------- */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                <input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search products by name, brand or category"
                  className="field pl-9"
                />
              </div>
              <button onClick={openCreate} className="btn btn-primary gap-2 px-4 py-2 text-xs">
                <Plus size={14} /> New product
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-navy-900/10 bg-white dark:border-white/10 dark:bg-white/5">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-navy-900/[0.03] text-[10px] uppercase tracking-wider text-navy-500 dark:bg-white/5 dark:text-navy-300">
                    <tr>
                      <th className="px-4 py-2.5 font-bold">Product</th>
                      <th className="px-3 py-2.5 font-bold">Category</th>
                      <th className="px-3 py-2.5 font-bold">Price</th>
                      <th className="px-3 py-2.5 font-bold">Stock</th>
                      <th className="px-3 py-2.5 font-bold">State</th>
                      <th className="px-4 py-2.5 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProducts.map((product) => (
                      <tr key={product.id} className="border-t border-navy-900/5 dark:border-white/5">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={product.images?.[0] || '/products/placeholder.svg'}
                              alt=""
                              className="h-9 w-9 rounded-lg object-cover"
                              loading="lazy"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-bold">{product.name}</p>
                              <p className="truncate text-[10px] text-navy-400">{product.brand}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 capitalize">{product.category}</td>
                        <td className="px-3 py-2.5">
                          <p className="font-bold">{money(product.price)}</p>
                          {product.mrp > product.price && (
                            <p className="text-[10px] text-navy-400 line-through">{money(product.mrp)}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`font-bold ${product.stock <= 3 ? 'text-rose-600' : product.stock <= 8 ? 'text-amber-600' : ''}`}>
                            {product.stock}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              product.active
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-navy-300'
                            }`}
                          >
                            {product.active ? 'Live' : 'Archived'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => openEdit(product)} className="rounded-lg p-1.5 text-navy-500 hover:bg-navy-900/5 dark:hover:bg-white/10" title="Edit">
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => removeProduct(product)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10" title="Archive">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {visibleProducts.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-navy-500 dark:text-navy-300">
                          No products match that search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- orders ---------------- */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                <input
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="Search by order number, name, email or mobile"
                  className="field pl-9"
                />
              </div>
              <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)} className="field max-w-[190px]">
                <option value="all">All statuses</option>
                {(statuses.length ? statuses : ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled']).map((status) => (
                  <option key={status} value={status}>
                    {stats?.statusLabels?.[status] || status}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              {orders.map((order) => (
                <article key={order.id} className="rounded-2xl border border-navy-900/10 bg-white p-4 dark:border-white/10 dark:bg-white/5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold">{order.orderNumber}</p>
                      <p className="text-[11px] text-navy-500 dark:text-navy-300">
                        {dateLabel(order.createdAt)} · {order.customer.fullName} · {order.customer.city}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_TONE[order.status] || ''}`}>
                        {stats?.statusLabels?.[order.status] || order.status}
                      </span>
                      <select
                        value={order.status}
                        onChange={(e) => setOrderStatusChange(e.target.value)}
                        className="field max-w-[160px] py-1.5 text-[11px]"
                        aria-label={`Update status for ${order.orderNumber}`}
                      >
                        {['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'].map((status) => (
                          <option key={status} value={status}>
                            {stats?.statusLabels?.[status] || status}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-[11px] text-navy-600 dark:text-navy-300">
                    <span>{order.items.reduce((sum, item) => sum + item.qty, 0)} items</span>
                    <span className="font-bold text-navy-900 dark:text-white">{money(order.pricing.total)}</span>
                    <span className="uppercase">{order.payment.method} · {order.payment.status}</span>
                    <span>{order.customer.mobile}</span>
                  </div>

                  <ul className="mt-3 space-y-1 border-t border-navy-900/5 pt-2 text-[11px] dark:border-white/5">
                    {order.items.map((item) => (
                      <li key={`${order.id}-${item.productId}`} className="flex justify-between gap-3">
                        <span className="min-w-0 flex-1 truncate">{item.name}</span>
                        <span className="shrink-0 text-navy-500 dark:text-navy-300">×{item.qty}</span>
                        <span className="shrink-0 font-semibold">{money(item.price * item.qty)}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
              {orders.length === 0 && (
                <p className="rounded-2xl border border-dashed border-navy-900/15 px-4 py-10 text-center text-xs text-navy-500 dark:border-white/15 dark:text-navy-300">
                  No orders match this filter yet.
                </p>
              )}
            </div>
          </div>
        )}

        {/* ---------------- customers ---------------- */}
        {tab === 'customers' && (
          <div className="overflow-hidden rounded-2xl border border-navy-900/10 bg-white dark:border-white/10 dark:bg-white/5">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-navy-900/[0.03] text-[10px] uppercase tracking-wider text-navy-500 dark:bg-white/5 dark:text-navy-300">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Customer</th>
                    <th className="px-3 py-2.5 font-bold">Contact</th>
                    <th className="px-3 py-2.5 font-bold">Orders</th>
                    <th className="px-3 py-2.5 font-bold">Spent</th>
                    <th className="px-3 py-2.5 font-bold">Joined</th>
                    <th className="px-4 py-2.5 text-right font-bold">Account</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.id} className="border-t border-navy-900/5 dark:border-white/5">
                      <td className="px-4 py-2.5 font-bold">{customer.name}</td>
                      <td className="px-3 py-2.5">
                        <p>{customer.email}</p>
                        {customer.mobile && <p className="text-[10px] text-navy-400">{customer.mobile}</p>}
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{customer.orderCount}</td>
                      <td className="px-3 py-2.5 font-bold">{money(customer.spent)}</td>
                      <td className="px-3 py-2.5">{dateLabel(customer.createdAt)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => toggleCustomer(customer)}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            customer.status === 'blocked'
                              ? 'bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-400/15 dark:text-rose-300'
                              : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-400/15 dark:text-emerald-300'
                          }`}
                        >
                          {customer.status === 'blocked' ? 'Blocked · reactivate' : 'Active · block'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {customers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-navy-500 dark:text-navy-300">
                        No customers have registered yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ---------------- messages ---------------- */}
        {tab === 'messages' && (
          <div className="space-y-3">
            {messages.map((message) => (
              <article key={message.id} className="rounded-2xl border border-navy-900/10 bg-white p-4 dark:border-white/10 dark:bg-white/5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-extrabold">{message.subject || 'Support message'}</p>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">{dateLabel(message.createdAt)}</span>
                </div>
                <p className="mt-1 text-[11px] text-navy-500 dark:text-navy-300">
                  {message.name} · {message.email}
                </p>
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed">{message.message}</p>
              </article>
            ))}
            {messages.length === 0 && (
              <p className="rounded-2xl border border-dashed border-navy-900/15 px-4 py-10 text-center text-xs text-navy-500 dark:border-white/15 dark:text-navy-300">
                The support inbox is empty.
              </p>
            )}
          </div>
        )}
      </main>

      {/* ---------------- product editor ---------------- */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={saveProduct}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-navy-900"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold">{editingId ? 'Edit product' : 'New product'}</h2>
              <button type="button" onClick={() => setEditorOpen(false)} className="rounded-lg p-1.5 hover:bg-navy-900/5 dark:hover:bg-white/10">
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-navy-300">Name</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="field" required />
              </label>

              <label>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-navy-300">Category</span>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="field" required>
                  <option value="">Choose…</option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-navy-300">Stock</span>
                <input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="field" />
              </label>

              <label>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-navy-300">Selling price (₹)</span>
                <input type="number" min="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="field" required />
              </label>

              <label>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-navy-300">MRP (₹)</span>
                <input type="number" min="1" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="field" />
              </label>

              <label className="sm:col-span-2">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-navy-300">Description</span>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="field min-h-[96px]"
                  required
                />
              </label>

              <label className="sm:col-span-2">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-navy-500 dark:text-navy-300">
                  Image URLs (one per line)
                </span>
                <textarea
                  value={form.images}
                  onChange={(e) => setForm({ ...form, images: e.target.value })}
                  className="field min-h-[64px] font-mono text-[11px]"
                  placeholder="/products/example.svg"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold">
              {([
                ['trending', 'Trending'],
                ['bestseller', 'Bestseller'],
                ['active', 'Visible in store'],
              ] as const).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                    className="h-4 w-4 rounded border-navy-300"
                  />
                  {label}
                </label>
              ))}
            </div>

            {formError && (
              <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {formError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditorOpen(false)} className="btn btn-ghost px-4 py-2 text-xs">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn btn-primary px-4 py-2 text-xs disabled:opacity-60">
                {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* helper kept outside so the select handler reads clearly */
function setOrderStatusChange(_status: string) {
  /* replaced per-render below */
}
