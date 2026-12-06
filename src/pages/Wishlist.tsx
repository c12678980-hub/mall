import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, ArrowRight, Trash2, ShoppingCart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { ProductCard } from '../components/ProductCard';
import { EmptyState, SectionHeading } from '../components/ui';
import { inr } from '../lib/format';

export default function Wishlist() {
  const { wishlist, addToCart, toggleWishlist } = useStore();
  const { toast } = useToast();

  const addAll = () => {
    const available = wishlist.filter((p) => p.stock > 0);
    if (available.length === 0) {
      toast('None of your saved items are in stock right now.', 'error');
      return;
    }
    available.forEach((product) => addToCart(product, 1));
    toast(`${available.length} item(s) moved to cart.`, 'success');
  };

  return (
    <div className="container-page py-6">
      <SectionHeading
        eyebrow="Saved for later"
        title="My wishlist"
        subtitle={`${wishlist.length} product${wishlist.length === 1 ? '' : 's'} saved`}
        action={
          wishlist.length > 0 ? (
            <div className="flex gap-2">
              <button type="button" onClick={addAll} className="btn-primary text-xs">
                <ShoppingCart className="h-3.5 w-3.5" /> Move all to cart
              </button>
              <button
                type="button"
                onClick={() => {
                  wishlist.forEach((product) => toggleWishlist(product));
                  toast('Wishlist cleared.', 'info');
                }}
                className="btn-ghost text-xs text-rose-600 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            </div>
          ) : undefined
        }
      />

      {wishlist.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          message="Tap the heart icon on any product to save it here for later."
          icon={Heart}
          action={
            <Link to="/products" className="btn-primary">
              Explore products <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />
      ) : (
        <motion.div layout className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {wishlist.map((product, index) => (
            <ProductCard key={product.id} product={product} index={index} />
          ))}
        </motion.div>
      )}

      {wishlist.length > 0 && (
        <p className="mt-6 text-center text-xs text-slate-400">
          Wishlist total value: <span className="font-extrabold text-navy-800 dark:text-navy-200">{inr(wishlist.reduce((sum, p) => sum + p.price, 0))}</span>
        </p>
      )}
    </div>
  );
}
