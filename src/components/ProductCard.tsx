import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, ShoppingCart, Scale, Zap, Star } from 'lucide-react';
import type { Product } from '../lib/types';
import { inr } from '../lib/format';
import { useStore } from '../context/StoreContext';
import { cn } from '../lib/format';

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { addToCart, toggleWishlist, isWishlisted, toggleCompare, isCompared } = useStore();
  const navigate = useNavigate();
  const wished = isWishlisted(product.id);
  const compared = isCompared(product.id);
  const outOfStock = product.stock <= 0;

  const buyNow = () => {
    addToCart(product, 1);
    navigate('/checkout');
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.3) }}
      className="group surface relative flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5">
        {product.discountPercent > 0 && (
          <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-extrabold text-white shadow">
            {product.discountPercent}% OFF
          </span>
        )}
        {product.isNew && <span className="rounded-md bg-navy-700 px-2 py-0.5 text-[11px] font-bold text-white shadow">NEW</span>}
        {product.bestseller && (
          <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-navy-950 shadow">BESTSELLER</span>
        )}
      </div>

      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={wished}
          className={cn(
            'rounded-full border border-white/60 bg-white/90 p-2 text-slate-600 shadow-sm backdrop-blur transition hover:scale-105 dark:border-white/10 dark:bg-navy-900/80 dark:text-slate-200',
            wished && 'text-rose-500 dark:text-rose-400',
          )}
        >
          <Heart className="h-4 w-4" fill={wished ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          onClick={() => toggleCompare(product)}
          aria-label={compared ? `Remove ${product.name} from comparison` : `Compare ${product.name}`}
          aria-pressed={compared}
          className={cn(
            'rounded-full border border-white/60 bg-white/90 p-2 text-slate-600 shadow-sm backdrop-blur transition hover:scale-105 dark:border-white/10 dark:bg-navy-900/80 dark:text-slate-200',
            compared && 'text-navy-600 dark:text-navy-300',
          )}
        >
          <Scale className="h-4 w-4" />
        </button>
      </div>

      <Link to={`/product/${product.slug}`} className="block overflow-hidden bg-slate-50 dark:bg-white/5">
        <img
          src={product.images[0]}
          alt={product.name}
          loading="lazy"
          className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
          }}
        />
      </Link>

      <div className="flex flex-1 flex-col p-3.5">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-navy-500 dark:text-navy-300">{product.brand}</p>
        <Link to={`/product/${product.slug}`} className="line-clamp-2 text-sm font-bold leading-snug text-navy-900 hover:text-navy-600 dark:text-white dark:hover:text-navy-200">
          {product.name}
        </Link>

        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
            {product.rating.toFixed(1)}
            <Star size={9} fill="currentColor" strokeWidth={0} />
          </span>
          <span className="text-[11px] text-slate-400">({product.ratingCount})</span>
          {product.sold > 0 && <span className="text-[11px] text-slate-400">· {product.sold} sold</span>}
        </div>

        <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
          <span className="text-lg font-extrabold text-navy-900 dark:text-white">{inr(product.price)}</span>
          {product.mrp > product.price && (
            <>
              <span className="text-xs text-slate-400 line-through">{inr(product.mrp)}</span>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                Save {inr(product.mrp - product.price)}
              </span>
            </>
          )}
        </div>

        <p className={cn('mt-1 text-[11px] font-semibold', outOfStock ? 'text-rose-500' : product.stock <= 5 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400')}>
          {outOfStock ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left in stock` : 'In stock'}
        </p>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => addToCart(product, 1)}
            disabled={outOfStock}
            className="btn-ghost flex-1 px-2 py-2 text-xs"
            aria-label={`Add ${product.name} to cart`}
          >
            <ShoppingCart className="h-3.5 w-3.5" /> Add
          </button>
          <button type="button" onClick={buyNow} disabled={outOfStock} className="btn-primary flex-1 px-2 py-2 text-xs">
            <Zap className="h-3.5 w-3.5" /> Buy Now
          </button>
        </div>
      </div>
    </motion.article>
  );
}
