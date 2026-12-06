import { Link } from 'react-router-dom';
import { Scale, X, ShoppingCart, ArrowRight, Check, Minus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EmptyState, SectionHeading, Rating } from '../components/ui';
import { inr } from '../lib/format';

export default function Compare() {
  const { compare, toggleCompare, addToCart, clearCompare } = useStore();

  const specKeys = Array.from(new Set(compare.flatMap((product) => Object.keys(product.specs ?? {}))));

  return (
    <div className="container-page py-6">
      <SectionHeading
        eyebrow="Side by side"
        title="Compare products"
        subtitle={`${compare.length} of 4 slots used`}
        action={
          compare.length > 0 ? (
            <button type="button" onClick={clearCompare} className="btn-ghost text-xs">
              <X className="h-3.5 w-3.5" /> Clear comparison
            </button>
          ) : undefined
        }
      />

      {compare.length === 0 ? (
        <EmptyState
          title="Nothing to compare yet"
          message="Use the compare icon on any product card to line up to 4 products side by side."
          icon={Scale}
          action={
            <Link to="/products" className="btn-primary">
              Browse products <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-32 border-b border-slate-100 p-3 text-left text-[11px] font-bold uppercase tracking-wide text-slate-400 dark:border-white/10">
                  Product
                </th>
                {compare.map((product) => (
                  <th key={product.id} className="border-b border-slate-100 p-3 text-left align-top dark:border-white/10">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => toggleCompare(product)}
                        aria-label={`Remove ${product.name} from comparison`}
                        className="absolute -right-1 -top-1 rounded-full bg-slate-100 p-1 text-slate-500 hover:bg-rose-100 hover:text-rose-600 dark:bg-white/10 dark:text-slate-300"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <Link to={`/product/${product.slug}`} className="block">
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="mx-auto h-24 w-24 rounded-xl object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                          }}
                        />
                        <p className="mt-2 line-clamp-2 text-xs font-bold text-navy-900 dark:text-white">{product.name}</p>
                      </Link>
                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-navy-500 dark:text-navy-300">{product.brand}</p>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Row label="Price">
                {compare.map((product) => (
                  <td key={product.id} className="p-3">
                    <span className="text-base font-extrabold text-navy-900 dark:text-white">{inr(product.price)}</span>
                    {product.mrp > product.price && <span className="ml-1.5 text-[11px] text-slate-400 line-through">{inr(product.mrp)}</span>}
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">{product.discountPercent}% off</p>
                  </td>
                ))}
              </Row>
              <Row label="Rating">
                {compare.map((product) => (
                  <td key={product.id} className="p-3">
                    <Rating value={product.rating} count={product.ratingCount} />
                  </td>
                ))}
              </Row>
              <Row label="Availability">
                {compare.map((product) => (
                  <td key={product.id} className="p-3">
                    {product.stock > 0 ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5" /> In stock ({product.stock})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-500">
                        <Minus className="h-3.5 w-3.5" /> Out of stock
                      </span>
                    )}
                  </td>
                ))}
              </Row>
              <Row label="Category">
                {compare.map((product) => (
                  <td key={product.id} className="p-3 text-xs capitalize text-slate-600 dark:text-slate-300">
                    {product.category} · {product.subcategory}
                  </td>
                ))}
              </Row>
              {specKeys.map((key) => (
                <Row key={key} label={key}>
                  {compare.map((product) => (
                    <td key={product.id} className="p-3 text-xs text-slate-600 dark:text-slate-300">
                      {product.specs?.[key] ?? '—'}
                    </td>
                  ))}
                </Row>
              ))}
              <Row label="Add to cart">
                {compare.map((product) => (
                  <td key={product.id} className="p-3">
                    <button
                      type="button"
                      onClick={() => addToCart(product, 1)}
                      disabled={product.stock <= 0}
                      className="btn-primary px-3 py-2 text-xs"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" /> Add
                    </button>
                  </td>
                ))}
              </Row>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr className="border-b border-slate-100 last:border-0 dark:border-white/10">
      <th className="p-3 text-left align-top text-[11px] font-bold uppercase tracking-wide text-slate-400">{label}</th>
      {children}
    </tr>
  );
}
