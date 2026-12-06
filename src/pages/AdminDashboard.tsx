import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
  MessageSquare,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Search,
  Upload,
  TrendingUp,
  IndianRupee,
  AlertTriangle,
  CheckCircle2,
  Truck,
  Clock,
  RefreshCw,
  Mail,
  Phone,
  ImageIcon,
  Menu,
} from 'lucide-react';
import { api } from '../lib/api';
import type { AdminCustomer, AdminStats, Category, Order, Product } from '../lib/types';
import { inr, formatDate, orderStatusLabel, paymentStatusLabel } from '../lib/format';
import { useToast } from '../context/ToastContext';

type Tab = 'overview' | 'products' | 'orders' | 'customers' | 'messages';

type ContactMessage = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  createdAt: string;
};

const STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

const emptyForm = {
  id: '',
  name: '',
  brand: '',
  category: 'electronics',
  subcategory: '',
  description: '',
  price: '',
  mrp: '',
  stock: '',
  images: '',
  specs: '',
  trending: false,
  bestseller: false,
  active: true,
};

type FormState = typeof emptyForm;

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>('overview');
  const [navOpen, setNavOpen] = useState(false);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [openOrder, setOpenOrder] = useState<Order | null>(null);

  const [form, setForm] = useState<FormState | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleAuthError = useCallback(
    (err: unknown) => {
      const status = (err as { status?: number }).status;
      if (status === 401 || status === 403) {
        sessionStorage.removeItem('js_admin_ok');
        navigate('/admin/login', { replace: true });
        return true;
      }
      return false;
    },
    [navigate],
  );

  const loadCore = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, prodRes] = await Promise.all([
        api.get<AdminStats>('/admin/stats'),
        api.get<{ products: Product[]; categories: Category[] }>('/admin/products'),
      ]);
      setStats(statsRes);
      setProducts(prodRes.products ?? []);
      setCategories(prodRes.categories ?? []);
    } catch (err) {
      if (!handleAuthError(err)) setError((err as Error).message || 'Could not load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, [handleAuthError]);

  const loadOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (orderFilter !== 'all') params.set('status', orderFilter);
      if (orderSearch.trim()) params.set('search', orderSearch.trim());
      const res = await api.get<{ orders: Order[] }>(`/admin/orders?${params.toString()}`);
      setOrders(res.orders ?? []);
    } catch (err) {
      if (!handleAuthError(err)) toast((err as Error).message || 'Could not load orders.', 'error');
    }
  }, [orderFilter, orderSearch, handleAuthError, toast]);

  const loadCustomers = useCallback(async () => {
    try {
      const res = await api.get<{ customers: AdminCustomer[] }>('/admin/customers');
      setCustomers(res.customers ?? []);
    } catch (err) {
      if (!handleAuthError(err)) toast((err as Error).message || 'Could not load customers.', 'error');
    }
  }, [handleAuthError, toast]);

  const loadMessages = useCallback(async () => {
    try {
      const res = await api.get<{ messages: ContactMessage[] }>('/admin/messages');
      setMessages(res.messages ?? []);
    } catch (err) {
      if (!handleAuthError(err)) toast((err as Error).message || 'Could not load messages.', 'error');
    }
  }, [handleAuthError, toast]);

  useEffect(() => {
    loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (tab === 'orders') loadOrders();
    if (tab === 'customers') loadCustomers();
    if (tab === 'messages') loadMessages();
  }, [tab, loadOrders, loadCustomers, loadMessages]);

  const logout = async () => {
    try {
      await api.post('/admin/logout');
    } catch {
      /* session already gone */
    }
    sessionStorage.removeItem('js_admin_ok');
    navigate('/admin/login', { replace: true });
  };

  const refresh = async () => {
    setBusy('refresh');
    await loadCore();
    if (tab === 'orders') await loadOrders();
    if (tab === 'customers') await loadCustomers();
    if (tab === 'messages') await loadMessages();
    setBusy('');
    toast('Dashboard refreshed.', 'success');
  };

  const openCreate = () => setForm({ ...emptyForm });

  const openEdit = (product: Product) =>
    setForm({
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      subcategory: product.subcategory,
      description: product.description,
      price: String(product.price),
      mrp: String(product.mrp),
      stock: String(product.stock),
      images: product.images.join('\n'),
      specs: Object.entries(product.specs ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n'),
      trending: product.trending,
      bestseller: product.bestseller,
      active: product.active,
    });

  const saveProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setBusy('save');
    const specs: Record<string, string> = {};
    form.specs
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        const idx = line.indexOf(':');
        if (idx > 0) specs[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      });

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.category,
      subcategory: form.subcategory.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      mrp: Number(form.mrp),
      stock: Number(form.stock),
      images: form.images.split('\n').map((s) => s.trim()).filter(Boolean),
      specs,
      trending: form.trending,
      bestseller: form.bestseller,
      active: form.active,
    };

    try {
      if (form.id) {
        const res = await api.put<{ product: Product }>(`/admin/products/${form.id}`, payload);
        setProducts((prev) => prev.map((p) => (p.id === res.product.id ? res.product : p)));
        toast('Product updated.', 'success');
      } else {
        const res = await api.post<{ product: Product }>('/admin/products', payload);
        setProducts((prev) => [res.product, ...prev]);
        toast('Product created.', 'success');
      }
      setForm(null);
      loadCore();
    } catch (err) {
      if (!handleAuthError(err)) toast((err as Error).message || 'Could not save the product.', 'error');
    } finally {
      setBusy('');
    }
  };

  const removeProduct = async (product: Product) => {
    if (!window.confirm(`Archive "${product.name}"? It will be hidden from the storefront.`)) return;
    setBusy(`del-${product.id}`);
    try {
      await api.del(`/admin/products/${product.id}`);
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, active: false } : p)));
      toast('Product archived.', 'success');
      loadCore();
    } catch (err) {
      if (!handleAuthError(err)) toast((err as Error).message || 'Could not archive the product.', 'error');
    } finally {
      setBusy('');
    }
  };

  const uploadImage = async (file: File) => {
    if (!form) return;
    if (file.size > 2.5 * 1024 * 1024) {
      toast('Image must be smaller than 2.5 MB.', 'error');
      return;
    }
    setBusy('upload');
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read that file.'));
      reader.readAsDataURL(file);
    });
    try {
      const res = await api.post<{ url: string }>('/admin/uploads', { dataUrl });
      setForm({ ...form, images: [form.images, res.url].filter(Boolean).join('\n') });
      toast('Image uploaded.', 'success');
    } catch (err) {
      toast((err as Error).message || 'Upload failed.', 'error');
    } finally {
      setBusy('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const changeOrderStatus = async (order: Order, status: string) => {
    setBusy(`order-${order.id}`);
    try {
      const res = await api.patch<{ order: Order }>(`/admin/orders/${order.id}/status`, { status });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      if (openOrder?.id === order.id) setOpenOrder(res.order);
      toast(`Order ${order.orderNumber} → ${orderStatusLabel(status)}.`, 'success');
      loadCore();
    } catch (err) {
      if (!handleAuthError(err)) toast((err as Error).message || 'Could not update the order.', 'error');
    } finally {
      setBusy('');
    }
  };

  const toggleCustomer = async (customer: AdminCustomer) => {
    const nextStatus = customer.status === 'blocked' ? 'active' : 'blocked';
    setBusy(`cust-${customer.id}`);
    try {
      await api.patch(`/admin/customers/${customer.id}/status`, { status: nextStatus });
      setCustomers((prev) => prev.map((c) => (c.id === customer.id ? { ...c, status: nextStatus } : c)));
      toast(`Customer ${nextStatus === 'blocked' ? 'blocked' : 'reactivated'}.`, 'success');
    } catch (err) {
      if (!handleAuthError(err)) toast((err as Error).message || 'Could not update the customer.', 'error');
    } finally {
      setBusy('');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q));
  }, [products, productSearch]);

  const maxSales = Math.max(1, ...(stats?.last7Days ?? []).map((d) => d.sales));

  const navItems: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-navy-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-white/10 dark:bg-navy-900/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setNavOpen((v) => !v)} className="rounded-lg p-2 text-slate-500 md:hidden" aria-label="Toggle navigation">
              <Menu className="h-5 w-5" />
            </button>
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-900 text-[11px] font-extrabold text-gold-300 dark:bg-white/10">JS</span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-navy-500 dark:text-navy-300">JITENDRA STORE</p>
              <p className="text-sm font-extrabold leading-tight text-navy-900 dark:text-white">Admin dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={refresh} disabled={busy === 'refresh'} className="btn-ghost text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${busy === 'refresh' ? 'animate-spin' : ''}`} /> <span className="hidden sm:inline">Refresh</span>
            </button>
            <button type="button" onClick={logout} className="btn-ghost text-xs text-rose-600 dark:text-rose-400">
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-5 px-4 py-5">
        <aside className={`${navOpen ? 'block' : 'hidden'} w-full shrink-0 md:block md:w-52`}>
          <nav className="surface sticky top-20 space-y-1 p-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setNavOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  tab === item.id
                    ? 'bg-navy-900 text-white dark:bg-white/15'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                <item.icon className="h-4 w-4" /> {item.label}
                {item.id === 'orders' && stats && stats.totals.pendingOrders > 0 && (
                  <span className="ml-auto rounded-full bg-gold-400 px-1.5 text-[10px] font-extrabold text-navy-900">{stats.totals.pendingOrders}</span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-4">
          {error && (
            <div className="surface flex items-center justify-between gap-3 border-l-4 border-rose-500 p-4">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">{error}</p>
              <button type="button" onClick={loadCore} className="btn-ghost text-xs">Retry</button>
            </div>
          )}

          {loading && !stats ? (
            <div className="surface grid place-items-center p-16">
              <Loader2 className="h-6 w-6 animate-spin text-navy-500" />
              <p className="mt-2 text-xs font-semibold text-slate-500">Loading dashboard…</p>
            </div>
          ) : tab === 'overview' && stats ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat icon={IndianRupee} label="Total sales" value={inr(stats.totals.sales)} tone="emerald" />
                <Stat icon={ShoppingBag} label="Orders" value={String(stats.totals.orders)} tone="navy" />
                <Stat icon={Package} label="Products" value={`${stats.totals.activeProducts}/${stats.totals.products}`} tone="gold" />
                <Stat icon={Users} label="Customers" value={String(stats.totals.customers)} tone="navy" />
                <Stat icon={Clock} label="Pending" value={String(stats.totals.pendingOrders)} tone="amber" />
                <Stat icon={Truck} label="In transit" value={String(stats.totals.shippedOrders)} tone="navy" />
                <Stat icon={CheckCircle2} label="Delivered" value={String(stats.totals.completedOrders)} tone="emerald" />
                <Stat icon={AlertTriangle} label="Cancelled" value={String(stats.totals.cancelledOrders)} tone="rose" />
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
                <div className="surface p-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-navy-900 dark:text-white">Sales · last 7 days</h2>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">₹ per day</span>
                  </div>
                  <div className="mt-4 flex h-40 items-end gap-2">
                    {stats.last7Days.map((day) => (
                      <div key={day.date} className="group flex flex-1 flex-col items-center gap-1">
                        <span className="text-[9px] font-bold text-slate-400 opacity-0 transition group-hover:opacity-100">{inr(day.sales)}</span>
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-navy-800 to-navy-500 transition-all dark:from-navy-700 dark:to-gold-400"
                          style={{ height: `${Math.max(4, Math.round((day.sales / maxSales) * 100))}%` }}
                          title={`${day.label}: ${inr(day.sales)} · ${day.orders} orders`}
                        />
                        <span className="text-[9px] font-semibold text-slate-400">{day.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="surface p-4">
                  <h2 className="text-sm font-extrabold text-navy-900 dark:text-white">Top products</h2>
                  {stats.topProducts.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-400">No sales recorded yet.</p>
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {stats.topProducts.map((p, i) => (
                        <li key={p.productId} className="flex items-center gap-2 text-xs">
                          <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-slate-100 text-[10px] font-extrabold text-slate-500 dark:bg-white/10 dark:text-slate-300">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate font-semibold text-navy-900 dark:text-white">{p.name}</span>
                          <span className="shrink-0 font-bold text-slate-500 dark:text-slate-400">{p.qty} · {inr(p.revenue)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <h2 className="mt-4 text-sm font-extrabold text-navy-900 dark:text-white">Low stock</h2>
                  {stats.lowStock.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-400">All products well stocked.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {stats.lowStock.map((p) => (
                        <li key={p.id} className="flex items-center justify-between text-xs">
                          <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">{p.name}</span>
                          <span className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${p.stock === 0 ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300'}`}>{p.stock} left</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="surface overflow-hidden">
                <div className="flex items-center justify-between p-4">
                  <h2 className="text-sm font-extrabold text-navy-900 dark:text-white">Recent orders</h2>
                  <button type="button" onClick={() => setTab('orders')} className="text-[11px] font-bold text-navy-700 hover:underline dark:text-navy-300">View all</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400 dark:bg-white/5">
                      <tr>
                        <th className="px-4 py-2 font-bold">Order</th>
                        <th className="px-4 py-2 font-bold">Customer</th>
                        <th className="px-4 py-2 font-bold">Total</th>
                        <th className="px-4 py-2 font-bold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.recentOrders.slice(0, 6).map((order) => (
                        <tr key={order.id} className="border-t border-slate-100 dark:border-white/10">
                          <td className="px-4 py-2 font-bold text-navy-900 dark:text-white">{order.orderNumber}</td>
                          <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{order.customer.fullName}</td>
                          <td className="px-4 py-2 font-bold text-slate-700 dark:text-slate-200">{inr(order.pricing.total)}</td>
                          <td className="px-4 py-2">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">{orderStatusLabel(order.status)}</span>
                          </td>
                        </tr>
                      ))}
                      {stats.recentOrders.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-slate-400">No orders yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : tab === 'products' ? (
            <div className="surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <h2 className="text-sm font-extrabold text-navy-900 dark:text-white">Products ({products.length})</h2>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search products" className="field w-44 py-1.5 pl-8 text-xs" />
                  </div>
                  <button type="button" onClick={openCreate} className="btn-primary text-xs">
                    <Plus className="h-3.5 w-3.5" /> Add product
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400 dark:bg-white/5">
                    <tr>
                      <th className="px-4 py-2 font-bold">Product</th>
                      <th className="px-4 py-2 font-bold">Category</th>
                      <th className="px-4 py-2 font-bold">Price</th>
                      <th className="px-4 py-2 font-bold">Stock</th>
                      <th className="px-4 py-2 font-bold">Flags</th>
                      <th className="px-4 py-2 text-right font-bold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((product) => (
                      <tr key={product.id} className="border-t border-slate-100 dark:border-white/10">
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <img
                              src={product.images[0]}
                              alt=""
                              className="h-9 w-9 rounded object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                              }}
                            />
                            <div className="min-w-0">
                              <p className="truncate font-bold text-navy-900 dark:text-white">{product.name}</p>
                              <p className="text-[10px] text-slate-400">{product.brand} · {product.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2 capitalize text-slate-600 dark:text-slate-300">{product.category}</td>
                        <td className="px-4 py-2">
                          <p className="font-bold text-navy-900 dark:text-white">{inr(product.price)}</p>
                          <p className="text-[10px] text-slate-400 line-through">{inr(product.mrp)}</p>
                        </td>
                        <td className="px-4 py-2">
                          <span className={`font-bold ${product.stock === 0 ? 'text-rose-500' : product.stock <= 8 ? 'text-amber-600' : 'text-emerald-600'}`}>{product.stock}</span>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex flex-wrap gap-1">
                            {product.trending && <span className="rounded bg-navy-100 px-1.5 py-0.5 text-[9px] font-bold text-navy-700 dark:bg-navy-500/20 dark:text-navy-200">Trending</span>}
                            {product.bestseller && <span className="rounded bg-gold-100 px-1.5 py-0.5 text-[9px] font-bold text-gold-700 dark:bg-gold-400/20 dark:text-gold-300">Bestseller</span>}
                            {!product.active && <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">Archived</span>}
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <button type="button" onClick={() => openEdit(product)} className="rounded p-1.5 text-navy-600 hover:bg-navy-50 dark:text-navy-300 dark:hover:bg-white/10" aria-label={`Edit ${product.name}`}>
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => removeProduct(product)} disabled={busy === `del-${product.id}`} className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10" aria-label={`Archive ${product.name}`}>
                              {busy === `del-${product.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredProducts.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">No products match that search.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'orders' ? (
            <div className="surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <h2 className="text-sm font-extrabold text-navy-900 dark:text-white">Orders ({orders.length})</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)} className="field w-40 py-1.5 text-xs">
                    <option value="all">All statuses</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{orderStatusLabel(s)}</option>
                    ))}
                  </select>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      loadOrders();
                    }}
                    className="relative"
                  >
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Order / customer" className="field w-48 py-1.5 pl-8 text-xs" />
                  </form>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400 dark:bg-white/5">
                    <tr>
                      <th className="px-4 py-2 font-bold">Order</th>
                      <th className="px-4 py-2 font-bold">Customer</th>
                      <th className="px-4 py-2 font-bold">Items</th>
                      <th className="px-4 py-2 font-bold">Total</th>
                      <th className="px-4 py-2 font-bold">Payment</th>
                      <th className="px-4 py-2 font-bold">Status</th>
                      <th className="px-4 py-2 text-right font-bold">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.id} className="border-t border-slate-100 dark:border-white/10">
                        <td className="px-4 py-2">
                          <p className="font-bold text-navy-900 dark:text-white">{order.orderNumber}</p>
                          <p className="text-[10px] text-slate-400">{formatDate(order.createdAt)}</p>
                        </td>
                        <td className="px-4 py-2">
                          <p className="font-semibold text-slate-700 dark:text-slate-200">{order.customer.fullName}</p>
                          <p className="text-[10px] text-slate-400">{order.customer.mobile}</p>
                        </td>
                        <td className="px-4 py-2 text-slate-600 dark:text-slate-300">{order.items.reduce((n, i) => n + i.qty, 0)}</td>
                        <td className="px-4 py-2 font-bold text-slate-800 dark:text-slate-100">{inr(order.pricing.total)}</td>
                        <td className="px-4 py-2">
                          <p className="font-semibold capitalize text-slate-600 dark:text-slate-300">{order.payment.method === 'cod' ? 'COD' : 'Razorpay'}</p>
                          <p className="text-[10px] text-slate-400">{paymentStatusLabel(order.payment.status)}</p>
                        </td>
                        <td className="px-4 py-2">
                          <select
                            value={order.status}
                            onChange={(e) => changeOrderStatus(order, e.target.value)}
                            disabled={busy === `order-${order.id}` || order.status === 'cancelled'}
                            className="field w-36 py-1 text-[11px] font-bold"
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>{orderStatusLabel(s)}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button type="button" onClick={() => setOpenOrder(order)} className="text-[11px] font-bold text-navy-700 hover:underline dark:text-navy-300">View</button>
                        </td>
                      </tr>
                    ))}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">No orders for this filter.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'customers' ? (
            <div className="surface overflow-hidden">
              <div className="p-4">
                <h2 className="text-sm font-extrabold text-navy-900 dark:text-white">Registered customers ({customers.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400 dark:bg-white/5">
                    <tr>
                      <th className="px-4 py-2 font-bold">Customer</th>
                      <th className="px-4 py-2 font-bold">Contact</th>
                      <th className="px-4 py-2 font-bold">Provider</th>
                      <th className="px-4 py-2 font-bold">Orders</th>
                      <th className="px-4 py-2 font-bold">Spent</th>
                      <th className="px-4 py-2 text-right font-bold">Account</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.id} className="border-t border-slate-100 dark:border-white/10">
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            {customer.photoUrl ? (
                              <img src={customer.photoUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
                            ) : (
                              <span className="grid h-7 w-7 place-items-center rounded-full bg-navy-100 text-[10px] font-extrabold text-navy-700 dark:bg-white/10 dark:text-navy-200">
                                {customer.name.slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-bold text-navy-900 dark:text-white">{customer.name}</p>
                              <p className="text-[10px] text-slate-400">Joined {formatDate(customer.createdAt)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-slate-600 dark:text-slate-300">
                          <p className="truncate">{customer.email ?? '—'}</p>
                          <p className="text-[10px] text-slate-400">{customer.phone ?? '—'}</p>
                        </td>
                        <td className="px-4 py-2 capitalize text-slate-600 dark:text-slate-300">{customer.provider}</td>
                        <td className="px-4 py-2 font-bold text-slate-700 dark:text-slate-200">{customer.orderCount}</td>
                        <td className="px-4 py-2 font-bold text-slate-700 dark:text-slate-200">{inr(customer.spent)}</td>
                        <td className="px-4 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => toggleCustomer(customer)}
                            disabled={busy === `cust-${customer.id}`}
                            className={`rounded-full px-2 py-1 text-[10px] font-extrabold ${
                              customer.status === 'blocked'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                            }`}
                          >
                            {customer.status === 'blocked' ? 'Blocked · unblock' : 'Active · block'}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {customers.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">No customers registered yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-sm font-extrabold text-navy-900 dark:text-white">Support messages ({messages.length})</h2>
              {messages.length === 0 && <div className="surface p-8 text-center text-xs text-slate-400">No messages received yet.</div>}
              {messages.map((message) => (
                <div key={message.id} className="surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-navy-900 dark:text-white">{message.subject || 'General enquiry'}</p>
                    <p className="text-[10px] text-slate-400">{formatDate(message.createdAt)}</p>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {message.name}</span>
                    <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {message.email}</span>
                    {message.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {message.phone}</span>}
                  </div>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">{message.message}</p>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Product editor */}
      {form && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 backdrop-blur-sm">
          <form onSubmit={saveProduct} className="my-6 w-full max-w-2xl rounded-2xl bg-white p-5 shadow-2xl dark:bg-navy-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-navy-900 dark:text-white">{form.id ? 'Edit product' : 'Add product'}</h3>
              <button type="button" onClick={() => setForm(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Name">
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="field" />
              </Field>
              <Field label="Brand">
                <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="field" />
              </Field>
              <Field label="Category">
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="field">
                  {(categories.length ? categories : [{ slug: 'electronics', name: 'Electronics' }]).map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Subcategory">
                <input value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} className="field" />
              </Field>
              <Field label="Selling price (₹)">
                <input required type="number" min="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="field" />
              </Field>
              <Field label="MRP (₹)">
                <input required type="number" min="1" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} className="field" />
              </Field>
              <Field label="Stock">
                <input required type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="field" />
              </Field>
              <Field label="Flags">
                <div className="flex flex-wrap items-center gap-3 pt-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={form.trending} onChange={(e) => setForm({ ...form, trending: e.target.checked })} /> Trending
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={form.bestseller} onChange={(e) => setForm({ ...form, bestseller: e.target.checked })} /> Bestseller
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
                  </label>
                </div>
              </Field>
            </div>

            <Field label="Description" className="mt-3">
              <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="field resize-none" />
            </Field>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Image URLs (one per line)">
                <textarea rows={3} value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} className="field resize-none font-mono text-[11px]" placeholder="/products/my-image.jpg" />
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadImage(file);
                    }}
                    className="hidden"
                    id="admin-upload"
                  />
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={busy === 'upload'} className="btn-ghost text-[11px]">
                    {busy === 'upload' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload image
                  </button>
                  <span className="text-[10px] text-slate-400">PNG/JPEG/WebP · max 2.5 MB</span>
                </div>
              </Field>
              <Field label="Specifications (Key: Value per line)">
                <textarea rows={5} value={form.specs} onChange={(e) => setForm({ ...form, specs: e.target.value })} className="field resize-none font-mono text-[11px]" placeholder={'Display: 6.7 inch AMOLED\nBattery: 5000 mAh'} />
              </Field>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className="btn-ghost text-xs">Cancel</button>
              <button type="submit" disabled={busy === 'save'} className="btn-primary text-xs">
                {busy === 'save' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} {form.id ? 'Save changes' : 'Create product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Order detail drawer */}
      {openOrder && (
        <div className="fixed inset-0 z-40 flex justify-end bg-navy-950/60 backdrop-blur-sm" onClick={() => setOpenOrder(null)}>
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-2xl dark:bg-navy-900" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Order</p>
                <h3 className="text-lg font-extrabold text-navy-900 dark:text-white">{openOrder.orderNumber}</h3>
                <p className="text-[11px] text-slate-400">{formatDate(openOrder.createdAt)}</p>
              </div>
              <button type="button" onClick={() => setOpenOrder(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Close order details">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs dark:bg-white/5">
              <p className="font-extrabold text-navy-900 dark:text-white">{openOrder.customer.fullName}</p>
              <p className="text-slate-500 dark:text-slate-400">{openOrder.customer.mobile} · {openOrder.customer.email}</p>
              <p className="mt-1 text-slate-500 dark:text-slate-400">
                {openOrder.customer.address}, {openOrder.customer.city}, {openOrder.customer.state} — {openOrder.customer.pincode}
              </p>
              {openOrder.customer.notes && <p className="mt-1 italic text-slate-400">Note: {openOrder.customer.notes}</p>}
            </div>

            <div className="mt-4 space-y-2">
              {openOrder.items.map((item) => (
                <div key={item.productId} className="flex items-center gap-2 text-xs">
                  <img
                    src={item.image ?? '/products/placeholder.svg'}
                    alt=""
                    className="h-10 w-10 rounded object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-navy-900 dark:text-white">{item.name}</p>
                    <p className="text-[10px] text-slate-400">Qty {item.qty} · {inr(item.price)}</p>
                  </div>
                  <p className="font-bold text-slate-700 dark:text-slate-200">{inr(item.price * item.qty)}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs dark:border-white/10">
              <Line label="Subtotal" value={inr(openOrder.pricing.subtotal)} />
              <Line label="Discount" value={`− ${inr(openOrder.pricing.discount)}`} />
              <Line label="Shipping" value={openOrder.pricing.shipping === 0 ? 'Free' : inr(openOrder.pricing.shipping)} />
              <Line label="Total" value={inr(openOrder.pricing.total)} bold />
              <p className="pt-1 text-[10px] text-slate-400">
                {openOrder.payment.method === 'cod' ? 'Cash on delivery' : 'Razorpay'} · {paymentStatusLabel(openOrder.payment.status)}
                {openOrder.coupon ? ` · coupon ${openOrder.coupon.code}` : ''}
              </p>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Timeline</p>
              <ol className="mt-2 space-y-1.5">
                {openOrder.timeline.map((entry, index) => (
                  <li key={`${entry.status}-${index}`} className="flex items-start gap-2 text-[11px]">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-navy-500" />
                    <div>
                      <p className="font-bold text-slate-700 dark:text-slate-200">{orderStatusLabel(entry.status)}</p>
                      <p className="text-[10px] text-slate-400">{formatDate(entry.at)}{entry.note ? ` · ${entry.note}` : ''}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {openOrder.status !== 'cancelled' && (
              <div className="mt-4 flex flex-wrap gap-2">
                {STATUSES.filter((s) => s !== 'cancelled').map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => changeOrderStatus(openOrder, s)}
                    disabled={openOrder.status === s || busy === `order-${openOrder.id}`}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${openOrder.status === s ? 'bg-navy-900 text-white dark:bg-white/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300'}`}
                  >
                    {orderStatusLabel(s)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => changeOrderStatus(openOrder, 'cancelled')}
                  className="rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-extrabold text-rose-700 hover:bg-rose-200 dark:bg-rose-500/20 dark:text-rose-300"
                >
                  Cancel order
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof TrendingUp; label: string; value: string; tone: 'navy' | 'emerald' | 'gold' | 'rose' | 'amber' }) {
  const tones: Record<string, string> = {
    navy: 'bg-navy-50 text-navy-700 dark:bg-navy-500/15 dark:text-navy-200',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    gold: 'bg-gold-50 text-gold-700 dark:bg-gold-400/15 dark:text-gold-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
  };
  return (
    <div className="surface p-3.5">
      <span className={`grid h-8 w-8 place-items-center rounded-lg ${tones[tone]}`}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="mt-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-lg font-extrabold leading-tight text-navy-900 dark:text-white">{value}</p>
    </div>
  );
}

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</span>
      {children}
    </label>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={bold ? 'font-extrabold text-navy-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}>{label}</span>
      <span className={bold ? 'font-extrabold text-navy-900 dark:text-white' : 'font-semibold text-slate-700 dark:text-slate-200'}>{value}</span>
    </div>
  );
}
