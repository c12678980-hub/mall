import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Sparkles,
  Zap,
  ShieldCheck,
  Truck,
  BadgeCheck,
  Smartphone,
  Shirt,
  Watch,
  Sofa,
  Gift,
  Mail,
  Star,
  TrendingUp,
  Clock,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Product, ProductListResponse, StoreConfig } from '../lib/types';
import { loadConfig } from '../lib/config';
import { ProductCard } from '../components/ProductCard';
import { Countdown, ProductSkeletonGrid, SectionHeading } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { useStore } from '../context/StoreContext';
import { inr } from '../lib/format';

const CATEGORY_CARDS = [
  { slug: 'electronics', name: 'Electronics', icon: Smartphone, blurb: 'Smartphones, laptops & audio' },
  { slug: 'fashion', name: 'Fashion', icon: Shirt, blurb: 'T-shirts, sneakers & more' },
  { slug: 'accessories', name: 'Accessories', icon: Watch, blurb: 'Bags, shades & wallets' },
  { slug: 'home-lifestyle', name: 'Home & Lifestyle', icon: Sofa, blurb: 'Lamps, bottles & decor' },
];

function useProducts(query: string) {
  const [data, setData] = useState<ProductListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .get<ProductListResponse>(`/products?${query}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Unable to load products');
      });
    return () => {
      cancelled = true;
    };
  }, [query]);
  return { data, error };
}

function NewsletterForm() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post<{ message?: string }>('/newsletter', { email });
      setDone(true);
      setEmail('');
      toast('You are subscribed! Watch your inbox for exclusive offers.', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 flex w-full max-w-md flex-col gap-2 sm:flex-row">
      <label className="sr-only" htmlFor="newsletter-email">
        Email address
      </label>
      <div className="relative flex-1">
        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          id="newsletter-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="field h-11 rounded-full border-white/20 bg-white/95 pl-10 text-sm text-navy-900 dark:bg-white/10 dark:text-white"
        />
      </div>
      <button type="submit" disabled={busy} className="btn-gold h-11 rounded-full px-5">
        {busy ? 'Joining…' : done ? 'Subscribed' : 'Subscribe'}
      </button>
    </form>
  );
}

export default function Home() {
  const [config, setConfig] = useState<StoreConfig | null>(null);
  const { config: storeConfig } = useStore();
  const trending = useProducts('sort=popularity&limit=8');
  const bestsellers = useProducts('sort=rating&limit=4');
  const newest = useProducts('sort=newest&limit=4');
  const deals = useProducts('sort=discount&limit=6');
  const recommended = useProducts('sort=price-asc&limit=4');

  useEffect(() => {
    loadConfig().then(setConfig).catch(() => setConfig(null));
  }, []);

  const flashEnd = useMemo(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return end.toISOString();
  }, []);

  const heroProduct = trending.data?.items[0];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero-mesh text-white">
        <div className="absolute inset-0 bg-grid opacity-[0.18]" />
        <div className="container-page relative grid gap-10 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> India's premium shopping destination
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
              Everything you love,
              <span className="block bg-gradient-to-r from-gold-300 via-gold-400 to-amber-200 bg-clip-text text-transparent">
                delivered with trust.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Genuine electronics, fashion, accessories and lifestyle picks — hand-checked quality, honest prices and
              free delivery above ₹999. Your Trusted Online Shopping Destination.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/products" className="btn-gold rounded-full px-6 py-3 text-sm">
                Shop All Products <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/products?sort=discount" className="btn rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm text-white backdrop-blur hover:bg-white/20">
                <Zap className="h-4 w-4" /> Today's Deals
              </Link>
            </div>

            <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              {[
                { icon: Truck, label: 'Free delivery', sub: 'Above ₹999' },
                { icon: ShieldCheck, label: 'Secure payments', sub: 'COD & online' },
                { icon: BadgeCheck, label: 'Genuine brands', sub: 'Verified stock' },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/15 bg-white/5 p-3 backdrop-blur">
                  <item.icon className="h-4 w-4 text-gold-300" />
                  <p className="mt-2 text-xs font-bold text-white">{item.label}</p>
                  <p className="text-[11px] text-slate-400">{item.sub}</p>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="relative hidden items-center justify-center lg:flex"
          >
            <div className="absolute h-72 w-72 rounded-full bg-navy-500/30 blur-3xl" />
            {heroProduct && (
              <Link
                to={`/product/${heroProduct.slug}`}
                className="group relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/20 bg-white/10 p-4 backdrop-blur-xl"
              >
                <div className="animate-floaty overflow-hidden rounded-2xl">
                  <img
                    src={heroProduct.images[0]}
                    alt={heroProduct.name}
                    className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-gold-300">Trending now</p>
                    <p className="line-clamp-1 text-sm font-bold text-white">{heroProduct.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold text-white">{inr(heroProduct.price)}</p>
                    <p className="text-[11px] text-slate-300 line-through">{inr(heroProduct.mrp)}</p>
                  </div>
                </div>
                <span className="absolute right-6 top-6 rounded-full bg-rose-600 px-2 py-1 text-[11px] font-extrabold text-white shadow">
                  {heroProduct.discountPercent}% OFF
                </span>
              </Link>
            )}
          </motion.div>
        </div>
      </section>

      {/* Categories */}
      <section className="container-page -mt-8 relative z-10">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {CATEGORY_CARDS.map((cat, i) => (
            <motion.div
              key={cat.slug}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * i, duration: 0.35 }}
            >
              <Link
                to={`/category/${cat.slug}`}
                className="surface group flex h-full items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-navy-300 hover:shadow-lg"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700 transition group-hover:bg-navy-700 group-hover:text-white dark:bg-white/10 dark:text-navy-200">
                  <cat.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-navy-900 dark:text-white">{cat.name}</span>
                  <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">{cat.blurb}</span>
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Flash sale */}
      <section className="container-page mt-12">
        <div className="overflow-hidden rounded-3xl bg-navy-sheen p-6 text-white shadow-glow sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300">
                <Zap className="h-3.5 w-3.5" /> Flash sale · today only
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white sm:text-3xl">
                Up to 50% off on premium picks
              </h2>
              <p className="mt-1 text-sm text-slate-300">Use code <span className="font-bold text-gold-300">WELCOME10</span> for an extra 10% off your first order.</p>
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/70">
                <Clock className="h-3.5 w-3.5" /> Ends in
              </span>
              <Countdown to={flashEnd} />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(deals.data?.items || []).map((product) => (
              <Link
                key={product.id}
                to={`/product/${product.slug}`}
                className="group rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur transition hover:bg-white/20"
              >
                <img src={product.images[0]} alt={product.name} className="aspect-square w-full rounded-xl object-cover" />
                <p className="mt-2 line-clamp-1 text-[11px] font-semibold text-white">{product.name}</p>
                <p className="text-xs font-extrabold text-gold-300">{inr(product.price)}</p>
              </Link>
            ))}
            {!deals.data && Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton aspect-square rounded-xl" />)}
          </div>
        </div>
      </section>

      {/* Trending */}
      <section className="container-page mt-14">
        <SectionHeading
          eyebrow="Hot right now"
          title="Trending products"
          subtitle="What shoppers across India are adding to their carts today"
          action={
            <Link to="/products?sort=popularity" className="btn-ghost rounded-full text-xs">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        {trending.error ? (
          <p className="surface p-6 text-sm text-rose-600">{trending.error}</p>
        ) : !trending.data ? (
          <ProductSkeletonGrid />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {trending.data.items.map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} />
            ))}
          </div>
        )}
      </section>

      {/* Promo banners */}
      <section className="container-page mt-14 grid gap-4 lg:grid-cols-2">
        <Link to="/category/fashion" className="group relative overflow-hidden rounded-3xl">
          <img src="/products/banner-fashion.jpg" alt="Fashion collection" className="h-56 w-full object-cover transition duration-500 group-hover:scale-105 sm:h-64" />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950/85 via-navy-950/40 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center p-6 text-white">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300">New season</p>
            <h3 className="mt-1 max-w-[14rem] font-display text-2xl font-extrabold leading-tight text-white">Fashion that fits every day</h3>
            <span className="mt-3 inline-flex w-max items-center gap-1 rounded-full bg-white px-4 py-2 text-xs font-bold text-navy-900">
              Explore fashion <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
        <Link to="/category/electronics" className="group relative overflow-hidden rounded-3xl">
          <img src="/products/banner-shop.jpg" alt="Electronics deals" className="h-56 w-full object-cover transition duration-500 group-hover:scale-105 sm:h-64" />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950/85 via-navy-950/40 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center p-6 text-white">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300">Smart living</p>
            <h3 className="mt-1 max-w-[14rem] font-display text-2xl font-extrabold leading-tight text-white">Upgrade your tech for less</h3>
            <span className="mt-3 inline-flex w-max items-center gap-1 rounded-full bg-white px-4 py-2 text-xs font-bold text-navy-900">
              Shop electronics <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      </section>

      {/* Bestsellers + new arrivals */}
      <section className="container-page mt-14 grid gap-10 lg:grid-cols-2">
        <div>
          <SectionHeading
            eyebrow="Customer favourites"
            title="Best selling"
            action={<Link to="/products?sort=rating" className="text-xs font-bold text-navy-700 dark:text-navy-300">See all</Link>}
          />
          {!bestsellers.data ? (
            <ProductSkeletonGrid count={4} />
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {bestsellers.data.items.slice(0, 4).map((product, i) => (
                <ProductCard key={product.id} product={product} index={i} />
              ))}
            </div>
          )}
        </div>
        <div>
          <SectionHeading
            eyebrow="Just landed"
            title="New arrivals"
            action={<Link to="/products?sort=newest" className="text-xs font-bold text-navy-700 dark:text-navy-300">See all</Link>}
          />
          {!newest.data ? (
            <ProductSkeletonGrid count={4} />
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {newest.data.items.slice(0, 4).map((product, i) => (
                <ProductCard key={product.id} product={product} index={i} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recommended */}
      <section className="container-page mt-14">
        <SectionHeading
          eyebrow="Picked for you"
          title="Recommended products"
          subtitle="Great value picks our team keeps recommending"
          action={
            <Link to="/products?sort=rating" className="btn-ghost rounded-full text-xs">
              <Star className="h-3.5 w-3.5" /> Top rated
            </Link>
          }
        />
        {!recommended.data ? (
          <ProductSkeletonGrid count={4} />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {recommended.data.items.slice(0, 4).map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} />
            ))}
          </div>
        )}
      </section>

      {/* Newsletter */}
      <section className="container-page mt-16">
        <div className="relative overflow-hidden rounded-3xl bg-hero-mesh p-8 text-white sm:p-12">
          <div className="absolute inset-0 bg-grid opacity-10" />
          <div className="relative grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300">
                <Gift className="h-3.5 w-3.5" /> Member benefits
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white sm:text-3xl">
                Get exclusive offers in your inbox
              </h2>
              <p className="mt-2 max-w-lg text-sm text-slate-300">
                Subscribe for early access to flash sales, new arrivals and members-only coupons. No spam — just the good
                stuff.
              </p>
              <NewsletterForm />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: TrendingUp, title: 'Early access', text: 'Shop sales first' },
                { icon: Gift, title: '₹500 welcome', text: 'Member-only coupons' },
                { icon: ShieldCheck, title: 'Secure', text: 'We never share data' },
                { icon: Star, title: '4.8/5 rated', text: 'Loved by shoppers' },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-white/15 bg-white/5 p-3 backdrop-blur">
                  <item.icon className="h-4 w-4 text-gold-300" />
                  <p className="mt-2 text-xs font-bold text-white">{item.title}</p>
                  <p className="text-[11px] text-slate-400">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="container-page mt-10 text-center text-xs text-slate-500 dark:text-slate-400">
        <p>
          {config?.brand.name || storeConfig?.brand.name || 'JITENDRA STORE'} ·{' '}
          {config?.brand.tagline || 'Your Trusted Online Shopping Destination.'}
        </p>
      </div>
    </div>
  );
}
