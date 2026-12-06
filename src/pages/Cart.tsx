import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Minus, Plus, Trash2, Heart, ShoppingBag, ArrowRight, Tag, ShieldCheck, Truck, Lock, X, Check } from 'lucide-react';
import { api } from '../lib/api';
import type { Coupon, Product, ProductListResponse } from '../lib/types';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, SectionHeading } from '../components/ui';
import { ProductCard } from '../components/ProductCard';
import { inr } from '../lib/format';

type CouponValidation = {
  coupon: { code: string; description: string; type: string; value: number; minSubtotal: number };
  discount: number;
  totals: { subtotal: number; discount: number; shipping: number; total: number };
};

export default function Cart() {
  const { cart, cartSubtotal, updateQty, removeFromCart, toggleWishlist, isWishlisted, config, recentlyViewed } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<CouponValidation | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [recommended, setRecommended] = useState<Product[]>([]);

  const freeAbove = config?.shipping.freeAbove ?? 999;
  const fee = config?.shipping.fee ?? 79;

  useEffect(() => {
    api
      .get<{ coupons: Coupon[] }>('/coupons')
      .then((res) => setCoupons(res.coupons))
      .catch(() => setCoupons([]));
    api
      .get<ProductListResponse>('/products?sort=rating&limit=4')
      .then((res) => setRecommended(res.items))
      .catch(() => setRecommended([]));
  }, []);

  useEffect(() => {
    if (!applied) return;
    if (cartSubtotal < applied.coupon.minSubtotal) {
      setApplied(null);
      sessionStorage.removeItem('js_coupon_code');
      toast('Coupon removed — cart total fell below its minimum.', 'info');
    }
  }, [cartSubtotal, applied, toast]);

  const discount = applied?.discount ?? 0;
  const shipping = cart.length === 0 ? 0 : cartSubtotal - discount >= freeAbove ? 0 : fee;
  const total = Math.max(0, cartSubtotal - discount) + shipping;

  const applyCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return;
    setCouponBusy(true);
    try {
      const res = await api.post<CouponValidation>('/coupons/validate', { code: code.trim(), subtotal: cartSubtotal });
      setApplied(res);
      sessionStorage.setItem('js_coupon_code', res.coupon.code);
      toast(`Coupon ${res.coupon.code} applied — you saved ${inr(res.discount)}.`, 'success');
      setCode('');
    } catch (err) {
      setApplied(null);
      sessionStorage.removeItem('js_coupon_code');
      toast((err as Error).message, 'error');
    } finally {
      setCouponBusy(false);
    }
  };

  const removeCoupon = () => {
    setApplied(null);
    sessionStorage.removeItem('js_coupon_code');
    toast('Coupon removed.', 'info');
  };

  if (cart.length === 0) {
    return (
      <div className="container-page py-10">
        <SectionHeading eyebrow="Your bag" title="Shopping cart" />
        <EmptyState
          title="Your cart is empty"
          message="Looks like you haven't added anything yet. Explore trending products and grab today's deals before they're gone."
          icon={ShoppingBag}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/products" className="btn-primary">
                Start shopping <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/wishlist" className="btn-ghost">
                View wishlist
              </Link>
            </div>
          }
        />
        {recommended.length > 0 && (
          <section className="mt-12">
            <SectionHeading eyebrow="Popular picks" title="You might like these" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {recommended.map((product, i) => (
                <ProductCard key={product.id} product={product} index={i} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="container-page py-6">
      <SectionHeading eyebrow="Your bag" title="Shopping cart" subtitle={`${cart.length} item${cart.length === 1 ? '' : 's'} in your cart`} />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {cart.map((entry) => {
            const { product, qty } = entry;
            const wished = isWishlisted(product.id);
            return (
              <motion.article key={product.id} layout className="surface flex gap-3 p-3 sm:gap-4 sm:p-4">
                <Link to={`/product/${product.slug}`} className="shrink-0 overflow-hidden rounded-xl bg-slate-50 dark:bg-white/5">
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    className="h-24 w-24 object-cover sm:h-28 sm:w-28"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                    }}
                  />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-navy-500 dark:text-navy-300">{product.brand}</p>
                      <Link to={`/product/${product.slug}`} className="line-clamp-2 text-sm font-bold text-navy-900 hover:underline dark:text-white">
                        {product.name}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {product.stock > 0 ? `In stock · ${product.stock} available` : 'Out of stock'}
                      </p>
                    </div>
                    <button type="button" onClick={() => removeFromCart(product.id)} aria-label={`Remove ${product.name} from cart`} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-white/10">
                        <button type="button" onClick={() => updateQty(product.id, qty - 1)} aria-label="Decrease quantity" className="grid h-8 w-8 place-items-center rounded-l-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-bold tabular-nums">{qty}</span>
                        <button type="button" onClick={() => updateQty(product.id, qty + 1)} disabled={qty >= product.stock} aria-label="Increase quantity" className="grid h-8 w-8 place-items-center rounded-r-full text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/5">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button type="button" onClick={() => toggleWishlist(product)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-500 dark:text-slate-400">
                        <Heart className="h-3.5 w-3.5" fill={wished ? 'currentColor' : 'none'} /> {wished ? 'Saved' : 'Save for later'}
                      </button>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-navy-900 dark:text-white">{inr(product.price * qty)}</p>
                      {product.mrp > product.price && <p className="text-[11px] text-slate-400 line-through">{inr(product.mrp * qty)}</p>}
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}

          <Link to="/products" className="btn-ghost mt-1 w-max text-xs">
            <ArrowRight className="h-3.5 w-3.5 rotate-180" /> Continue shopping
          </Link>
        </div>

        {/* Summary */}
        <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <div className="surface p-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">Order summary</h2>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Subtotal</span>
                <span className="font-bold">{inr(cartSubtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Coupon ({applied?.coupon.code})</span>
                  <span className="font-bold">−{inr(discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-300">Shipping</span>
                <span className="font-bold">{shipping === 0 ? 'FREE' : inr(shipping)}</span>
              </div>
              {shipping > 0 && (
                <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                  Add {inr(freeAbove - (cartSubtotal - discount))} more for free delivery.
                </p>
              )}
              <div className="border-t border-slate-100 pt-3 dark:border-white/10">
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-extrabold">Total</span>
                  <span className="text-xl font-extrabold text-navy-900 dark:text-white">{inr(total)}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">Inclusive of all taxes</p>
              </div>
            </div>

            <button type="button" onClick={() => navigate('/checkout')} className="btn-primary mt-4 w-full py-3">
              Proceed to checkout <ArrowRight className="h-4 w-4" />
            </button>

            <div className="mt-3 grid grid-cols-3 gap-1 text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="flex flex-col items-center gap-1"><Lock className="h-3.5 w-3.5" /> Secure</span>
              <span className="flex flex-col items-center gap-1"><Truck className="h-3.5 w-3.5" /> Fast delivery</span>
              <span className="flex flex-col items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Easy returns</span>
            </div>
          </div>

          <div className="surface p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Tag className="h-3.5 w-3.5" /> Coupons
            </h2>
            {applied ? (
              <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <div>
                  <p className="flex items-center gap-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                    <Check className="h-3.5 w-3.5" /> {applied.coupon.code}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">You save {inr(applied.discount)}</p>
                </div>
                <button type="button" onClick={removeCoupon} aria-label="Remove coupon" className="rounded-full p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <form onSubmit={applyCoupon} className="mt-3 flex gap-2">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  aria-label="Coupon code"
                  className="field h-10 flex-1 text-xs font-bold uppercase tracking-wide"
                />
                <button type="submit" disabled={couponBusy} className="btn-ghost h-10 px-3 text-xs">
                  {couponBusy ? 'Checking…' : 'Apply'}
                </button>
              </form>
            )}

            {coupons.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {coupons.slice(0, 4).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setCode(c.code)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-slate-200 px-2.5 py-1.5 text-left text-[11px] transition hover:border-navy-400 dark:border-white/15"
                  >
                    <span>
                      <span className="font-extrabold text-navy-800 dark:text-navy-200">{c.code}</span>
                      <span className="ml-1.5 text-slate-500 dark:text-slate-400">{c.description}</span>
                    </span>
                    <span className="shrink-0 font-bold text-emerald-600 dark:text-emerald-400">
                      {c.type === 'percent' ? `${c.value}%` : inr(c.value)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {recentlyViewed.length > 0 && (
        <section className="mt-14">
          <SectionHeading eyebrow="Recently viewed" title="Pick up where you left off" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {recentlyViewed.slice(0, 4).map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
