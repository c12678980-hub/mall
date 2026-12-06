import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SlidersHorizontal, X, Search, ChevronRight, Star, Tag } from 'lucide-react';
import { api } from '../lib/api';
import type { ProductListResponse } from '../lib/types';
import { ProductCard } from '../components/ProductCard';
import { EmptyState, Pagination, ProductSkeletonGrid } from '../components/ui';
import { cn } from '../lib/format';

const SORTS = [
  { value: 'relevance', label: 'Featured' },
  { value: 'popularity', label: 'Popularity' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest first' },
  { value: 'rating', label: 'Customer rating' },
  { value: 'discount', label: 'Biggest discount' },
];

const TAGS = [
  { value: '', label: 'All products' },
  { value: 'deals', label: 'Deals' },
  { value: 'trending', label: 'Trending' },
  { value: 'bestseller', label: 'Bestsellers' },
  { value: 'new', label: 'New arrivals' },
];

const RATINGS = [4, 3, 2];

export default function Products() {
  const routeParams = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<ProductListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const category = routeParams.category || params.get('category') || 'all';
  const search = params.get('q') || '';
  const sort = params.get('sort') || 'relevance';
  const tag = params.get('tag') || '';
  const brand = params.get('brand') || '';
  const minRating = params.get('minRating') || '0';
  const page = Math.max(1, Number(params.get('page') || 1));
  const minPriceParam = params.get('minPrice') || '';
  const maxPriceParam = params.get('maxPrice') || '';

  const [minPrice, setMinPrice] = useState(minPriceParam);
  const [maxPrice, setMaxPrice] = useState(maxPriceParam);

  useEffect(() => {
    setMinPrice(minPriceParam);
    setMaxPrice(maxPriceParam);
  }, [minPriceParam, maxPriceParam]);

  const query = useMemo(() => {
    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('limit', '12');
    qs.set('sort', sort);
    if (search) qs.set('q', search);
    if (category && category !== 'all') qs.set('category', category);
    if (tag) qs.set('tag', tag);
    if (brand) qs.set('brand', brand);
    if (minRating && minRating !== '0') qs.set('minRating', minRating);
    if (minPriceParam) qs.set('minPrice', minPriceParam);
    if (maxPriceParam) qs.set('maxPrice', maxPriceParam);
    return qs.toString();
  }, [page, sort, search, category, tag, brand, minRating, minPriceParam, maxPriceParam]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<ProductListResponse>(`/products?${query}`)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Unable to load products.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const update = (patch: Record<string, string | null>, { resetPage = true } = {}) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([key, value]) => {
      if (value === null || value === '' || value === '0' || value === 'all') next.delete(key);
      else next.set(key, value);
    });
    if (resetPage) next.delete('page');
    setParams(next, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeCategory = data?.facets.categories.find((c) => c.slug === category);
  const heading = activeCategory ? activeCategory.name : 'All Products';
  const activeFilterCount = [search, category !== 'all', tag, brand, minRating !== '0', minPriceParam, maxPriceParam].filter(Boolean).length;

  const filterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Categories</h3>
        <ul className="space-y-1">
          <li>
            <button
              type="button"
              onClick={() => update({ category: null })}
              className={cn(
                'w-full rounded-lg px-3 py-2 text-left text-sm transition',
                category === 'all'
                  ? 'bg-navy-700 font-bold text-white'
                  : 'text-slate-600 hover:bg-navy-50 dark:text-slate-300 dark:hover:bg-white/5',
              )}
            >
              All categories
            </button>
          </li>
          {(data?.facets.categories || []).map((c) => (
            <li key={c.slug}>
              <button
                type="button"
                onClick={() => update({ category: c.slug })}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition',
                  category === c.slug
                    ? 'bg-navy-700 font-bold text-white'
                    : 'text-slate-600 hover:bg-navy-50 dark:text-slate-300 dark:hover:bg-white/5',
                )}
              >
                <span>{c.name}</span>
                <span className="text-xs opacity-70">{c.count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Price (₹)</h3>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ minPrice: minPrice || null, maxPrice: maxPrice || null });
          }}
        >
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min"
            aria-label="Minimum price"
            className="field h-9 text-sm"
          />
          <span className="text-slate-400">–</span>
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max"
            aria-label="Maximum price"
            className="field h-9 text-sm"
          />
          <button type="submit" className="btn-primary h-9 px-3 text-xs">
            Go
          </button>
        </form>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: 'Under ₹500', min: '', max: '500' },
            { label: '₹500 – ₹2,000', min: '500', max: '2000' },
            { label: '₹2,000 – ₹10,000', min: '2000', max: '10000' },
            { label: 'Above ₹10,000', min: '10000', max: '' },
          ].map((range) => (
            <button
              key={range.label}
              type="button"
              onClick={() => update({ minPrice: range.min || null, maxPrice: range.max || null })}
              className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-navy-400 hover:text-navy-700 dark:border-white/10 dark:text-slate-300"
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Customer rating</h3>
        <div className="space-y-1">
          {RATINGS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => update({ minRating: minRating === String(r) ? null : String(r) })}
              className={cn(
                'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition',
                minRating === String(r)
                  ? 'bg-navy-700 font-bold text-white'
                  : 'text-slate-600 hover:bg-navy-50 dark:text-slate-300 dark:hover:bg-white/5',
              )}
            >
              <span className="inline-flex items-center gap-0.5">
                {r}
                <Star className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />
              </span>
              <span>& above</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Brands</h3>
        <div className="flex flex-wrap gap-1.5">
          {(data?.facets.brands || []).slice(0, 14).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => update({ brand: brand === b ? null : b })}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition',
                brand === b
                  ? 'border-navy-700 bg-navy-700 text-white'
                  : 'border-slate-200 text-slate-600 hover:border-navy-400 dark:border-white/10 dark:text-slate-300',
              )}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      <button type="button" onClick={() => setParams(new URLSearchParams(), { replace: true })} className="btn-ghost w-full text-xs">
        <X className="h-3.5 w-3.5" /> Clear all filters
      </button>
    </div>
  );

  return (
    <div className="container-page py-6">
      <nav className="mb-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-navy-700 dark:hover:text-white">
          Home
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link to="/products" className="hover:text-navy-700 dark:hover:text-white">
          Products
        </Link>
        {activeCategory && (
          <>
            <ChevronRight className="h-3 w-3" />
            <span className="font-semibold text-navy-800 dark:text-white">{activeCategory.name}</span>
          </>
        )}
      </nav>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-900 dark:text-white sm:text-3xl">
            {search ? `Results for “${search}”` : heading}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {loading && !data ? 'Loading products…' : `${data?.total ?? 0} product${(data?.total ?? 0) === 1 ? '' : 's'} found`}
            {data && data.total > 0 && ` · page ${data.page} of ${data.pages}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowFilters(true)} className="btn-ghost h-10 text-xs lg:hidden">
            <SlidersHorizontal className="h-4 w-4" /> Filters
            {activeFilterCount > 0 && (
              <span className="ml-1 rounded-full bg-navy-700 px-1.5 text-[10px] font-bold text-white">{activeFilterCount}</span>
            )}
          </button>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Sort by
            <select value={sort} onChange={(e) => update({ sort: e.target.value === 'relevance' ? null : e.target.value })} className="field h-10 w-44 text-xs font-semibold">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {TAGS.map((t) => (
          <button
            key={t.value || 'all'}
            type="button"
            onClick={() => update({ tag: t.value || null })}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-bold transition',
              tag === t.value
                ? 'bg-navy-800 text-white shadow-glow dark:bg-white dark:text-navy-900'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-navy-700 dark:bg-white/5 dark:text-slate-300 dark:ring-white/10',
            )}
          >
            {t.value === 'deals' && <Tag className="mr-1 inline h-3 w-3" />}
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <div className="surface sticky top-24 p-4">{filterPanel}</div>
        </aside>

        <div>
          {error ? (
            <EmptyState title="We couldn't load products" message={error} action={<button type="button" onClick={() => setParams(params, { replace: true })} className="btn-primary">Retry</button>} />
          ) : loading && !data ? (
            <ProductSkeletonGrid />
          ) : data && data.items.length === 0 ? (
            <EmptyState
              title="No products match your filters"
              message="Try a different search term, widen the price range, or clear the filters to see everything."
              icon={Search}
              action={
                <button type="button" onClick={() => setParams(new URLSearchParams(), { replace: true })} className="btn-primary">
                  Clear filters
                </button>
              }
            />
          ) : (
            <>
              <motion.div layout className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                {data?.items.map((product, i) => (
                  <ProductCard key={product.id} product={product} index={i} />
                ))}
              </motion.div>
              <Pagination page={data?.page || 1} pages={data?.pages || 1} onChange={(p) => update({ page: String(p) }, { resetPage: false })} />
            </>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" aria-label="Close filters" className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm" onClick={() => setShowFilters(false)} />
          <motion.div initial={{ x: '-100%' }} animate={{ x: 0 }} className="absolute inset-y-0 left-0 w-[86%] max-w-sm overflow-y-auto bg-white p-5 dark:bg-navy-950">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Filters</h2>
              <button type="button" onClick={() => setShowFilters(false)} className="btn-ghost h-9 w-9 p-0" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            {filterPanel}
            <button type="button" onClick={() => setShowFilters(false)} className="btn-primary mt-5 w-full">
              Show results
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
