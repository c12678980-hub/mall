import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { InstallAppButton } from './InstallApp';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  ShoppingCart,
  Heart,
  User,
  Menu,
  X,
  Moon,
  Sun,
  LogOut,
  Package,
  LayoutDashboard,
  Scale,
  Truck,
  ShieldCheck,
  RotateCcw,
  Headphones,
  Crown,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { Product } from '../lib/types';
import { inr, cn } from '../lib/format';

const CATEGORY_LINKS = [
  { label: 'Electronics', to: '/category/electronics' },
  { label: 'Fashion', to: '/category/fashion' },
  { label: 'Accessories', to: '/category/accessories' },
  { label: 'Home & Lifestyle', to: '/category/home-lifestyle' },
];

const MAIN_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'All Products', to: '/products' },
  ...CATEGORY_LINKS,
  { label: 'About Us', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

function useDebounced<T>(value: T, delay = 260) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

function SearchBar({ onNavigate, autoFocus = false }: { onNavigate?: () => void; autoFocus?: boolean }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounced = useDebounced(query);
  const navigate = useNavigate();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = debounced.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    api
      .get<{ items: Product[] }>(`/products?q=${encodeURIComponent(term)}&limit=6`, controller.signal)
      .then((res) => setResults(res.items))
      .catch(() => setResults([]))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [debounced]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    setOpen(false);
    onNavigate?.();
    navigate(`/products?q=${encodeURIComponent(term)}`);
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <form onSubmit={submit} role="search" className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search for products, brands and more…"
          aria-label="Search products"
          className="field h-11 rounded-full border-transparent bg-white/95 pl-11 pr-24 text-sm shadow-sm dark:bg-white/10"
        />
        <button type="submit" className="absolute right-1.5 top-1.5 rounded-full bg-navy-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-navy-600">
          Search
        </button>
      </form>

      <AnimatePresence>
        {open && query.trim().length >= 2 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute inset-x-0 top-14 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-navy-950"
          >
            {loading && <p className="px-4 py-3 text-xs text-slate-500">Searching…</p>}
            {!loading && results.length === 0 && (
              <p className="px-4 py-3 text-xs text-slate-500">No products matched “{query.trim()}”.</p>
            )}
            <ul className="max-h-80 overflow-y-auto">
              {results.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/product/${item.slug}`}
                    onClick={() => {
                      setOpen(false);
                      onNavigate?.();
                    }}
                    className="flex items-center gap-3 px-3 py-2 transition hover:bg-navy-50 dark:hover:bg-white/5"
                  >
                    <img src={item.images[0]} alt="" className="h-11 w-11 rounded-lg object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-navy-900 dark:text-white">{item.name}</span>
                      <span className="text-xs text-slate-500">{item.category.replace('-', ' & ')}</span>
                    </span>
                    <span className="text-sm font-bold text-navy-700 dark:text-navy-200">{inr(item.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {results.length > 0 && (
              <button
                type="button"
                onClick={submit as unknown as () => void}
                className="flex w-full items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs font-bold text-navy-700 dark:border-white/10 dark:text-navy-200"
              >
                View all results <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (!user) {
    return (
      <Link to="/login" className="btn-ghost h-10 gap-1.5 rounded-full px-3 text-xs sm:px-4">
        <User className="h-4 w-4" />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2 py-1.5 transition hover:border-navy-300 dark:border-white/15 dark:bg-white/5"
      >
        {user.photoUrl ? (
          <img src={user.photoUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
        ) : (
          <span className="grid h-6 w-6 place-items-center rounded-full bg-navy-700 text-[11px] font-bold text-white">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="hidden max-w-24 truncate text-xs font-semibold sm:block">{user.name.split(' ')[0]}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            role="menu"
            className="absolute right-0 top-12 z-50 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-white/10 dark:bg-navy-950"
          >
            <div className="px-3 py-2">
              <p className="truncate text-sm font-bold text-navy-900 dark:text-white">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email || user.phone}</p>
            </div>
            <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />
            {[
              { to: '/account', label: 'My Account', icon: User },
              { to: '/account?tab=orders', label: 'My Orders', icon: Package },
              { to: '/wishlist', label: 'Wishlist', icon: Heart },
              { to: '/compare', label: 'Compare Products', icon: Scale },
            ].map((item) => (
              <Link
                key={item.label}
                to={item.to}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-navy-50 dark:text-slate-200 dark:hover:bg-white/5"
              >
                <item.icon className="h-4 w-4" /> {item.label}
              </Link>
            ))}
            <div className="my-1 h-px bg-slate-100 dark:bg-white/10" />
            <Link
              to="/admin/login"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-navy-50 dark:text-slate-200 dark:hover:bg-white/5"
            >
              <LayoutDashboard className="h-4 w-4" /> Admin Login
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setOpen(false);
                await logout();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SiteLayout() {
  const { cartCount, wishlist, compare, theme, toggleTheme } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setMobileSearch(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname, location.search]);

  const marquee = useMemo(
    () =>
      'FREE delivery on orders above ₹999  •  Extra 10% off with code WELCOME10  •  7-day easy returns  •  100% secure payments  •  Cash on Delivery available across India',
    [],
  );

  return (
    <div className="flex min-h-screen flex-col">
      <div className="overflow-hidden bg-navy-950 text-white">
        <div className="flex w-max animate-marquee gap-16 whitespace-nowrap py-2 text-[11px] font-semibold tracking-wide text-white/80">
          <span>{marquee}</span>
          <span aria-hidden>{marquee}</span>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-navy-950/85">
        <div className="container-page flex h-16 items-center gap-3">
          <button
            type="button"
            className="btn-ghost h-10 w-10 p-0 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/" className="flex shrink-0 items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-navy-700 to-navy-500 text-white shadow-glow">
              <Crown className="h-5 w-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-extrabold tracking-tight text-navy-950 dark:text-white sm:text-base">
                JITENDRA <span className="text-navy-600 dark:text-navy-300">STORE</span>
              </span>
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 sm:block">
                Trusted Shopping Destination
              </span>
            </span>
          </Link>

          <div className="mx-auto hidden max-w-xl flex-1 md:block">
            <SearchBar />
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileSearch((v) => !v)}
              className="btn-ghost h-10 w-10 p-0 md:hidden"
              aria-label="Search products"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="btn-ghost h-10 w-10 p-0"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <InstallAppButton className="btn-ghost hidden h-10 items-center gap-1.5 rounded-full px-3 text-xs lg:inline-flex" />
            <Link to="/compare" className="btn-ghost relative hidden h-10 w-10 p-0 sm:inline-flex" aria-label="Compare products">
              <Scale className="h-4 w-4" />
              {compare.length > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-navy-700 px-1 text-[10px] font-bold text-white">
                  {compare.length}
                </span>
              )}
            </Link>
            <Link to="/wishlist" className="btn-ghost relative h-10 w-10 p-0" aria-label="Wishlist">
              <Heart className="h-4 w-4" />
              {wishlist.length > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {wishlist.length}
                </span>
              )}
            </Link>
            <Link to="/cart" className="btn-ghost relative h-10 gap-1.5 rounded-full px-3" aria-label={`Cart with ${cartCount} items`}>
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden text-xs font-bold sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-extrabold text-navy-950">
                  {cartCount}
                </span>
              )}
            </Link>
            <AccountMenu />
          </div>
        </div>

        {mobileSearch && (
          <div className="container-page pb-3 md:hidden">
            <SearchBar autoFocus onNavigate={() => setMobileSearch(false)} />
          </div>
        )}

        <nav className="hidden border-t border-slate-100 dark:border-white/5 lg:block" aria-label="Main navigation">
          <div className="container-page flex items-center gap-1 overflow-x-auto no-scrollbar">
            {MAIN_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative whitespace-nowrap px-3 py-3 text-[13px] font-semibold transition',
                    isActive
                      ? 'text-navy-700 dark:text-white'
                      : 'text-slate-600 hover:text-navy-700 dark:text-slate-300 dark:hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {link.label}
                    {isActive && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-navy-600 dark:bg-navy-300" />}
                  </>
                )}
              </NavLink>
            ))}
            <Link
              to="/products?sort=discount"
              className="ml-auto flex items-center gap-1 whitespace-nowrap px-3 py-3 text-[13px] font-bold text-rose-600 dark:text-rose-400"
            >
              <Sparkles className="h-3.5 w-3.5" /> Flash Deals
            </Link>
          </div>
        </nav>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 lg:hidden"
          >
            <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 240 }}
              className="relative flex h-full w-[82%] max-w-xs flex-col overflow-y-auto bg-white p-4 dark:bg-navy-950"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-extrabold text-navy-950 dark:text-white">
                  <Crown className="h-4 w-4 text-navy-600 dark:text-navy-300" /> JITENDRA STORE
                </span>
                <button type="button" className="btn-ghost h-9 w-9 p-0" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex flex-col gap-1">
                {MAIN_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                        isActive
                          ? 'bg-navy-50 text-navy-800 dark:bg-white/10 dark:text-white'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5',
                      )
                    }
                  >
                    {link.label}
                    <ChevronRight className="h-4 w-4 opacity-40" />
                  </NavLink>
                ))}
              </nav>
              <div className="my-4 h-px bg-slate-100 dark:bg-white/10" />
              <div className="flex flex-col gap-1">
                {[
                  { to: '/account', label: 'My Account' },
                  { to: '/cart', label: `Cart (${cartCount})` },
                  { to: '/wishlist', label: `Wishlist (${wishlist.length})` },
                  { to: '/compare', label: 'Compare' },
                  { to: '/download', label: 'Download App' },
                  { to: '/faq', label: 'FAQ' },
                  { to: '/admin/login', label: 'Admin Login' },
                ].map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
              <div className="mt-auto rounded-2xl bg-navy-50 p-3 text-xs text-navy-800 dark:bg-white/5 dark:text-slate-300">
                <p className="font-bold">Need help?</p>
                <p className="mt-1">Call +91 98765 43210 or email support@jitendrastore.in</p>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 bg-navy-950 text-slate-300">
        <div className="border-b border-white/10">
          <div className="container-page grid gap-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Truck, title: 'Free & fast delivery', text: 'On all orders above ₹999' },
              { icon: RotateCcw, title: '7-day easy returns', text: 'No-questions-asked policy' },
              { icon: ShieldCheck, title: '100% secure payments', text: 'COD & verified gateways' },
              { icon: Headphones, title: 'Dedicated support', text: 'Mon–Sat, 9 AM to 9 PM' },
            ].map((item) => (
              <div key={item.title} className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-gold-400">
                  <item.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="text-xs text-slate-400">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link to="/" className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-navy-600 to-navy-400 text-white">
                <Crown className="h-5 w-5" />
              </span>
              <span className="text-base font-extrabold text-white">JITENDRA STORE</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Your Trusted Online Shopping Destination. Premium electronics, fashion, accessories and lifestyle products
              delivered across India with genuine brands and honest prices.
            </p>
            <div className="mt-4 flex gap-2 text-[11px] font-semibold">
              <span className="rounded-md bg-white/10 px-2 py-1">COD</span>
              <span className="rounded-md bg-white/10 px-2 py-1">UPI</span>
              <span className="rounded-md bg-white/10 px-2 py-1">Razorpay</span>
              <span className="rounded-md bg-white/10 px-2 py-1">GST invoice</span>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Quick Links</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                { to: '/', label: 'Home' },
                { to: '/products', label: 'All Products' },
                { to: '/products?sort=discount', label: 'Flash Deals' },
                { to: '/wishlist', label: 'Wishlist' },
                { to: '/compare', label: 'Compare Products' },
                { to: '/download', label: 'Download App' },
                { to: '/account', label: 'My Account' },
                { to: '/cart', label: 'Shopping Cart' },
              ].map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="text-slate-400 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Customer Support</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                { to: '/contact', label: 'Contact Us' },
                { to: '/faq', label: 'FAQ' },
                { to: '/account?tab=orders', label: 'Track Your Order' },
                { to: '/about', label: 'About Us' },
                { to: '/privacy', label: 'Privacy Policy' },
                { to: '/terms', label: 'Terms & Conditions' },
                { to: '/admin/login', label: 'Admin Login' },
              ].map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="text-slate-400 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">Shop Categories</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {CATEGORY_LINKS.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="text-slate-400 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-xs font-bold text-white">support@jitendrastore.in</p>
              <p className="text-xs text-slate-400">+91 98765 43210</p>
              <p className="mt-1 text-[11px] text-slate-500">Mon–Sat · 9:00 AM – 9:00 PM IST</p>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-center text-xs text-slate-400 sm:flex-row sm:text-left">
            <p className="font-semibold text-slate-300">© 2026 JITENDRA STORE. All Rights Reserved.</p>
            <p>
              Owned by <span className="font-semibold text-white">Jitendra</span> · Your Trusted Online Shopping
              Destination.
            </p>
            <div className="flex gap-3">
              <Link to="/privacy" className="transition hover:text-white">
                Privacy
              </Link>
              <Link to="/terms" className="transition hover:text-white">
                Terms
              </Link>
              <Link to="/faq" className="transition hover:text-white">
                FAQ
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export { CATEGORY_LINKS, MAIN_LINKS, SearchBar };
