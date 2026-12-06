import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Heart,
  ShoppingCart,
  Zap,
  Scale,
  Truck,
  ShieldCheck,
  RotateCcw,
  ChevronRight,
  Minus,
  Plus,
  Check,
  MapPin,
  Star,
  BadgeCheck,
  Share2,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { Product, Review } from '../lib/types';
import { ProductCard } from '../components/ProductCard';
import { EmptyState, PageLoader, Rating, SectionHeading, Spinner, StarInput } from '../components/ui';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn, formatDate, inr } from '../lib/format';

type DetailResponse = {
  product: Product;
  reviews: Review[];
  related: Product[];
  ratingBreakdown: { stars: number; count: number }[];
};

export default function ProductDetail() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isWishlisted, toggleCompare, isCompared, addRecentlyViewed } = useStore();
  const { user } = useAuth();
  const { toast } = useToast();

  const [data, setData] = useState<DetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [pincode, setPincode] = useState('');
  const [deliveryNote, setDeliveryNote] = useState<string | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setActiveImage(0);
    setQty(1);
    api
      .get<DetailResponse>(`/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        addRecentlyViewed(res.product);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Product not found.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const product = data?.product;
  const wished = product ? isWishlisted(product.id) : false;
  const compared = product ? isCompared(product.id) : false;
  const outOfStock = !product || product.stock <= 0;

  const savings = useMemo(() => (product ? Math.max(0, product.mrp - product.price) : 0), [product]);

  const buyNow = () => {
    if (!product) return;
    addToCart(product, qty);
    navigate('/checkout');
  };

  const checkDelivery = (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(pincode)) {
      setDeliveryNote('Enter a valid 6-digit PIN code.');
      return;
    }
    const eta = new Date();
    eta.setDate(eta.getDate() + (Number(pincode[0]) % 3) + 2);
    setDeliveryNote(
      `Delivery available to ${pincode} by ${eta.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })} · Free above ₹999`,
    );
  };

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product) return;
    setReviewBusy(true);
    try {
      const res = await api.post<{ review: Review; reviews: Review[] }>(`/products/${product.id}/reviews`, {
        rating: reviewRating,
        title: reviewTitle,
        body: reviewBody,
      });
      setData((prev) => (prev ? { ...prev, reviews: res.reviews } : prev));
      setReviewTitle('');
      setReviewBody('');
      setReviewRating(5);
      toast('Thanks! Your review has been published.', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not submit your review.', 'error');
    } finally {
      setReviewBusy(false);
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: product?.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Product link copied to clipboard.', 'success');
      }
    } catch {
      /* user cancelled sharing */
    }
  };

  if (error) {
    return (
      <div className="container-page py-12">
        <EmptyState title="Product unavailable" message={error} action={<Link to="/products" className="btn-primary">Browse all products</Link>} />
      </div>
    );
  }

  if (!data || !product) return <PageLoader label="Loading product details…" />;

  const totalReviews = data.reviews.length;
  const maxBreakdown = Math.max(1, ...data.ratingBreakdown.map((r) => r.count));

  return (
    <div className="container-page py-6">
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-navy-700 dark:hover:text-white">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link to={`/category/${product.category}`} className="capitalize hover:text-navy-700 dark:hover:text-white">
          {product.category.replace('-', ' & ')}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="line-clamp-1 font-semibold text-navy-800 dark:text-white">{product.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_1fr] xl:grid-cols-[1.05fr_1fr]">
        {/* Gallery */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="surface overflow-hidden p-3">
            <motion.div key={activeImage} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="overflow-hidden rounded-2xl bg-slate-50 dark:bg-white/5">
              <img
                src={product.images[activeImage] || product.images[0]}
                alt={`${product.name} image ${activeImage + 1}`}
                className="aspect-square w-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                }}
              />
            </motion.div>
            {product.images.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {product.images.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    aria-label={`View image ${i + 1}`}
                    aria-pressed={i === activeImage}
                    className={cn(
                      'h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition',
                      i === activeImage ? 'border-navy-700' : 'border-transparent opacity-70 hover:opacity-100',
                    )}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <div className="surface flex flex-col items-center gap-1 p-3">
              <Truck className="h-4 w-4 text-navy-600 dark:text-navy-300" /> Free delivery
            </div>
            <div className="surface flex flex-col items-center gap-1 p-3">
              <RotateCcw className="h-4 w-4 text-navy-600 dark:text-navy-300" /> 7-day returns
            </div>
            <div className="surface flex flex-col items-center gap-1 p-3">
              <ShieldCheck className="h-4 w-4 text-navy-600 dark:text-navy-300" /> Secure payment
            </div>
          </div>
        </div>

        {/* Info */}
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-navy-500 dark:text-navy-300">{product.brand}</p>
              <h1 className="mt-1 font-display text-2xl font-extrabold leading-tight text-navy-900 dark:text-white sm:text-3xl">
                {product.name}
              </h1>
            </div>
            <button type="button" onClick={share} className="btn-ghost h-9 w-9 shrink-0 p-0" aria-label="Share product">
              <Share2 className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Rating value={product.rating} count={product.ratingCount} />
            <span className="text-xs text-slate-400">·</span>
            <a href="#reviews" className="text-xs font-semibold text-navy-700 hover:underline dark:text-navy-300">
              {totalReviews} review{totalReviews === 1 ? '' : 's'}
            </a>
            {product.sold > 0 && <span className="text-xs text-slate-400">· {product.sold} sold</span>}
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-2">
            <span className="text-3xl font-extrabold text-navy-900 dark:text-white">{inr(product.price)}</span>
            {product.mrp > product.price && (
              <>
                <span className="text-base text-slate-400 line-through">{inr(product.mrp)}</span>
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                  {product.discountPercent}% off
                </span>
              </>
            )}
          </div>
          {savings > 0 && <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">You save {inr(savings)}</p>}
          <p className="mt-1 text-[11px] text-slate-400">Inclusive of all taxes · EMI options available at checkout</p>

          <div className="mt-3 flex flex-wrap gap-2">
            {product.isNew && <span className="rounded-full bg-navy-100 px-2.5 py-1 text-[11px] font-bold uppercase text-navy-800 dark:bg-navy-500/20 dark:text-navy-200">New arrival</span>}
            {product.bestseller && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold uppercase text-amber-900 dark:bg-amber-400/20 dark:text-amber-200">Bestseller</span>}
            {product.trending && <span className="rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold uppercase text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">Trending</span>}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{product.description}</p>

          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <p className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
              <BadgeCheck className="h-4 w-4" /> Available offers
            </p>
            <ul className="mt-1.5 space-y-1 text-emerald-900/80 dark:text-emerald-200/80">
              <li>• Bank offer: 5% instant discount on select cards</li>
              <li>• Use coupon <span className="font-bold">WELCOME10</span> for 10% off your first order</li>
              <li>• No-cost EMI from ₹{Math.max(99, Math.round(product.price / 6)).toLocaleString('en-IN')}/month</li>
            </ul>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold',
                outOfStock
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
              )}
            >
              <Check className="h-3 w-3" /> {outOfStock ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">Ships within 24 hours</span>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-white/10">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-10 w-10 place-items-center rounded-l-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5" aria-label="Decrease quantity">
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-bold tabular-nums" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))}
                className="grid h-10 w-10 place-items-center rounded-r-full text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button type="button" onClick={() => addToCart(product, qty)} disabled={outOfStock} className="btn-ghost flex-1 py-3">
              <ShoppingCart className="h-4 w-4" /> Add to cart
            </button>
            <button type="button" onClick={buyNow} disabled={outOfStock} className="btn-primary flex-1 py-3">
              <Zap className="h-4 w-4" /> Buy now
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => toggleWishlist(product)} className="btn-ghost flex-1 py-2 text-xs" aria-pressed={wished}>
              <Heart className={cn('h-4 w-4', wished && 'text-rose-500')} fill={wished ? 'currentColor' : 'none'} /> {wished ? 'Saved' : 'Wishlist'}
            </button>
            <button type="button" onClick={() => toggleCompare(product)} className="btn-ghost flex-1 py-2 text-xs" aria-pressed={compared}>
              <Scale className="h-4 w-4" /> {compared ? 'In comparison' : 'Compare'}
            </button>
          </div>

          <form onSubmit={checkDelivery} className="surface mt-4 p-3">
            <label htmlFor="pincode" className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
              <MapPin className="h-3.5 w-3.5" /> Check delivery availability
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="pincode"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit PIN code"
                className="field h-10 flex-1 text-sm"
              />
              <button type="submit" className="btn-primary h-10 px-4 text-xs">
                Check
              </button>
            </div>
            {deliveryNote && <p className="mt-2 text-xs font-semibold text-navy-700 dark:text-navy-300">{deliveryNote}</p>}
          </form>

          {Object.keys(product.specs || {}).length > 0 && (
            <div className="surface mt-4 overflow-hidden">
              <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-extrabold dark:border-white/10">Specifications</h2>
              <dl className="divide-y divide-slate-100 text-sm dark:divide-white/10">
                {Object.entries(product.specs).map(([key, value]) => (
                  <div key={key} className="grid grid-cols-[40%_1fr] gap-2 px-4 py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">{key}</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-200">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" className="mt-14">
        <SectionHeading eyebrow="Verified feedback" title="Ratings & reviews" subtitle={`${totalReviews} customer review${totalReviews === 1 ? '' : 's'} for this product`} />
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="surface h-max p-5">
            <div className="flex items-end gap-3">
              <span className="text-4xl font-extrabold text-navy-900 dark:text-white">{product.rating.toFixed(1)}</span>
              <div className="pb-1">
                <Rating value={product.rating} />
                <p className="text-xs text-slate-500 dark:text-slate-400">{product.ratingCount} ratings</p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {data.ratingBreakdown.map((row) => (
                <div key={row.stars} className="flex items-center gap-2 text-xs">
                  <span className="w-8 text-slate-500 dark:text-slate-400">{row.stars}★</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${(row.count / maxBreakdown) * 100}%` }} />
                  </div>
                  <span className="w-6 text-right text-slate-400">{row.count}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-white/10">
              <h3 className="text-sm font-extrabold">Write a review</h3>
              {user ? (
                <form onSubmit={submitReview} className="mt-2 space-y-2">
                  <StarInput value={reviewRating} onChange={setReviewRating} />
                  <input
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Review title (optional)"
                    maxLength={120}
                    className="field h-10 text-sm"
                  />
                  <textarea
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder="Share what you liked or disliked (min 10 characters)"
                    rows={3}
                    maxLength={1200}
                    required
                    minLength={10}
                    className="field text-sm"
                  />
                  <button type="submit" disabled={reviewBusy} className="btn-primary w-full py-2 text-xs">
                    {reviewBusy ? <Spinner label="Posting…" /> : 'Submit review'}
                  </button>
                </form>
              ) : (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  <Link to="/login" className="font-bold text-navy-700 hover:underline dark:text-navy-300">
                    Sign in
                  </Link>{' '}
                  to share your experience with this product.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {data.reviews.length === 0 ? (
              <EmptyState title="No reviews yet" message="Be the first to review this product and help other shoppers decide." icon={Star} />
            ) : (
              data.reviews.map((review) => (
                <article key={review.id} className="surface p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-navy-900 dark:text-white">{review.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {review.name} · {formatDate(review.createdAt)}
                        {review.verified && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 font-bold text-emerald-600 dark:text-emerald-400">
                            <BadgeCheck className="h-3 w-3" /> Verified
                          </span>
                        )}
                      </p>
                    </div>
                    <Rating value={review.rating} />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{review.body}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {data.related.length > 0 && (
        <section className="mt-14">
          <SectionHeading
            eyebrow="You may also like"
            title="Related products"
            action={<Link to={`/category/${product.category}`} className="btn-ghost rounded-full text-xs">View category</Link>}
          />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {data.related.map((item, i) => (
              <ProductCard key={item.id} product={item} index={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
