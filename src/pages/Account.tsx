import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  User as UserIcon,
  Package,
  MapPin,
  Heart,
  History,
  LogOut,
  Plus,
  Trash2,
  ChevronRight,
  ShieldCheck,
  Mail,
  Phone,
  Loader2,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Address, Order } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { inr, formatDate, orderStatusLabel } from '../lib/format';
import { Badge, EmptyState, PageLoader } from '../components/ui';
import { ProductCard } from '../components/ProductCard';

type Tab = 'profile' | 'orders' | 'addresses' | 'wishlist' | 'recent';

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'profile', label: 'My profile', icon: UserIcon },
  { id: 'orders', label: 'My orders', icon: Package },
  { id: 'addresses', label: 'Saved addresses', icon: MapPin },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'recent', label: 'Recently viewed', icon: History },
];

const BLANK_ADDRESS: Address = { id: '', fullName: '', mobile: '', address: '', city: '', state: '', pincode: '', landmark: '' };

export default function Account() {
  const { user, loading, logout, saveProfile } = useAuth();
  const { wishlist, recentlyViewed } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<Tab>('profile');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [name, setName] = useState(user?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [draft, setDraft] = useState<Address>(BLANK_ADDRESS);
  const [addingAddress, setAddingAddress] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api
      .get<{ orders: Order[] }>('/orders')
      .then((res) => setOrders(res.orders))
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  }, [user]);

  if (loading) return <PageLoader label="Loading your account…" />;
  if (!user) return null;

  const saveName = async () => {
    if (name.trim().length < 3) {
      toast('Name must be at least 3 characters.', 'error');
      return;
    }
    setSavingName(true);
    try {
      await saveProfile({ name: name.trim() });
      toast('Profile updated.', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSavingName(false);
    }
  };

  const addAddress = async () => {
    if (!draft.fullName.trim() || !/^\d{10}$/.test(draft.mobile.replace(/\D/g, '').slice(-10)) || draft.address.trim().length < 10 || !draft.city.trim() || !draft.state.trim() || !/^\d{6}$/.test(draft.pincode)) {
      toast('Fill name, 10-digit mobile, address, city, state and 6-digit PIN.', 'error');
      return;
    }
    setSavingAddress(true);
    try {
      const next: Address = { ...draft, id: `addr_${Date.now()}`, mobile: draft.mobile.replace(/\D/g, '').slice(-10) };
      await saveProfile({ addresses: [next, ...user.addresses].slice(0, 6) });
      setDraft(BLANK_ADDRESS);
      setAddingAddress(false);
      toast('Address saved.', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSavingAddress(false);
    }
  };

  const removeAddress = async (id: string) => {
    try {
      await saveProfile({ addresses: user.addresses.filter((a) => a.id !== id) });
      toast('Address removed.', 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const doLogout = async () => {
    await logout();
    toast('You have been signed out.', 'info');
    navigate('/');
  };

  return (
    <div className="container-page py-6">
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        {/* Sidebar */}
        <aside className="surface h-max p-4">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-white/10">
            {user.photoUrl ? (
              <img src={user.photoUrl} alt={user.name} className="h-12 w-12 rounded-full object-cover ring-2 ring-navy-100 dark:ring-white/10" />
            ) : (
              <div className="grid h-12 w-12 place-items-center rounded-full bg-navy-700 text-base font-extrabold text-white">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-navy-900 dark:text-white">{user.name}</p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{user.email ?? user.phone ?? 'Signed in'}</p>
            </div>
          </div>
          <nav className="mt-3 space-y-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  tab === id
                    ? 'bg-navy-700 text-white shadow-glow'
                    : 'text-slate-600 hover:bg-navy-50 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
                {id === 'orders' && orders.length > 0 && (
                  <span className={`ml-auto rounded-full px-1.5 text-[10px] ${tab === id ? 'bg-white/20' : 'bg-slate-100 dark:bg-white/10'}`}>{orders.length}</span>
                )}
              </button>
            ))}
            <button type="button" onClick={doLogout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </nav>
        </aside>

        {/* Content */}
        <div>
          {tab === 'profile' && (
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <div className="surface p-5">
                <h1 className="section-title">My profile</h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Manage your personal information.</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Full name</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} className="field" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Email</span>
                    <input value={user.email ?? '—'} readOnly className="field bg-slate-50 dark:bg-white/5" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Mobile</span>
                    <input value={user.phone ?? '—'} readOnly className="field bg-slate-50 dark:bg-white/5" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Sign-in method</span>
                    <input value={user.provider} readOnly className="field bg-slate-50 capitalize dark:bg-white/5" />
                  </label>
                </div>
                <button type="button" onClick={saveName} disabled={savingName} className="btn-primary mt-4">
                  {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save changes
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Orders" value={orders.length} icon={Package} />
                <Stat label="Wishlist" value={wishlist.length} icon={Heart} />
                <Stat label="Addresses" value={user.addresses.length} icon={MapPin} />
              </div>

              <div className="surface flex flex-wrap items-center justify-between gap-3 p-5">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Account status: <span className="font-extrabold uppercase text-emerald-600 dark:text-emerald-400">{user.status}</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  {user.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {user.email}</span>}
                  {user.phone && <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {user.phone}</span>}
                </div>
              </div>
            </motion.section>
          )}

          {tab === 'orders' && (
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <div className="surface p-5">
                <h1 className="section-title">My orders</h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Track, review and reorder your purchases.</p>
              </div>
              {ordersLoading ? (
                <div className="surface p-10 text-center text-sm text-slate-500">Loading orders…</div>
              ) : orders.length === 0 ? (
                <EmptyState
                  title="No orders yet"
                  message="When you place your first order it will appear here with live tracking."
                  icon={Package}
                  action={<Link to="/products" className="btn-primary">Browse products</Link>}
                />
              ) : (
                orders.map((order) => (
                  <article key={order.id} className="surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-white/10">
                      <div>
                        <p className="text-sm font-extrabold text-navy-900 dark:text-white">{order.orderNumber}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{formatDate(order.createdAt)} · {order.items.length} item(s)</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={order.status === 'cancelled' ? 'red' : order.status === 'delivered' ? 'green' : 'navy'}>
                          {orderStatusLabel(order.status)}
                        </Badge>
                        <span className="text-sm font-extrabold">{inr(order.pricing.total)}</span>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
                      {order.items.slice(0, 4).map((item) => (
                        <img
                          key={item.productId}
                          src={item.image ?? '/products/placeholder.svg'}
                          alt={item.name}
                          className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                          }}
                        />
                      ))}
                    </div>
                    <Link to={`/orders/${order.orderNumber}`} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-navy-700 hover:underline dark:text-navy-300">
                      View details <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </article>
                ))
              )}
            </motion.section>
          )}

          {tab === 'addresses' && (
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <div className="surface p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="section-title">Saved addresses</h1>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Up to 6 addresses for faster checkout.</p>
                  </div>
                  <button type="button" onClick={() => setAddingAddress((v) => !v)} className="btn-ghost text-xs">
                    <Plus className="h-3.5 w-3.5" /> {addingAddress ? 'Cancel' : 'Add address'}
                  </button>
                </div>

                {addingAddress && (
                  <div className="mt-4 grid gap-2.5 rounded-xl border border-dashed border-slate-300 p-3 sm:grid-cols-2 dark:border-white/15">
                    <input value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} placeholder="Full name" className="field" />
                    <input value={draft.mobile} onChange={(e) => setDraft({ ...draft, mobile: e.target.value })} placeholder="Mobile number" className="field" inputMode="numeric" />
                    <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} placeholder="Address" className="field sm:col-span-2" />
                    <input value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} placeholder="City" className="field" />
                    <input value={draft.state} onChange={(e) => setDraft({ ...draft, state: e.target.value })} placeholder="State" className="field" />
                    <input value={draft.pincode} onChange={(e) => setDraft({ ...draft, pincode: e.target.value })} placeholder="PIN code" className="field" maxLength={6} inputMode="numeric" />
                    <input value={draft.landmark ?? ''} onChange={(e) => setDraft({ ...draft, landmark: e.target.value })} placeholder="Landmark (optional)" className="field" />
                    <button type="button" onClick={addAddress} disabled={savingAddress} className="btn-primary sm:col-span-2">
                      {savingAddress ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save address
                    </button>
                  </div>
                )}
              </div>

              {user.addresses.length === 0 ? (
                <EmptyState title="No saved addresses" message="Add a delivery address to check out faster next time." icon={MapPin} />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {user.addresses.map((address) => (
                    <article key={address.id} className="surface relative p-4">
                      <p className="text-sm font-extrabold text-navy-900 dark:text-white">{address.fullName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{address.mobile}</p>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {address.address}, {address.city}, {address.state} — {address.pincode}
                      </p>
                      <button type="button" onClick={() => removeAddress(address.id)} className="absolute right-2 top-2 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10" aria-label="Remove address">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </motion.section>
          )}

          {tab === 'wishlist' && (
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div className="surface mb-3 p-5">
                <h1 className="section-title">Wishlist</h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{wishlist.length} saved item(s)</p>
              </div>
              {wishlist.length === 0 ? (
                <EmptyState title="Your wishlist is empty" message="Tap the heart on any product to save it here." icon={Heart} action={<Link to="/products" className="btn-primary">Find products</Link>} />
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {wishlist.map((product, i) => (
                    <ProductCard key={product.id} product={product} index={i} />
                  ))}
                </div>
              )}
            </motion.section>
          )}

          {tab === 'recent' && (
            <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div className="surface mb-3 p-5">
                <h1 className="section-title">Recently viewed</h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Products you opened recently.</p>
              </div>
              {recentlyViewed.length === 0 ? (
                <EmptyState title="Nothing here yet" message="Browse a few products and they will show up here." icon={History} action={<Link to="/products" className="btn-primary">Start browsing</Link>} />
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {recentlyViewed.map((product, i) => (
                    <ProductCard key={product.id} product={product} index={i} />
                  ))}
                </div>
              )}
            </motion.section>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, icon: Icon }: { label: string; value: number; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="surface flex items-center gap-3 p-4">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-300">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-lg font-extrabold text-navy-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}
