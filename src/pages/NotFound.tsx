import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Compass, Home, ShoppingBag, Search } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-12">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-navy-500 dark:text-navy-300">Error 404</p>
        <h1 className="mt-3 text-5xl font-extrabold tracking-tight text-navy-900 dark:text-white">Page not found</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-slate-600 dark:text-slate-300">
          The page you are looking for may have moved, or the link may be incorrect. Let&apos;s get you back to shopping.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link to="/" className="btn-primary">
            <Home className="h-4 w-4" /> Go to homepage
          </Link>
          <Link to="/products" className="btn-ghost">
            <ShoppingBag className="h-4 w-4" /> Browse products
          </Link>
          <Link to="/contact" className="btn-ghost">
            <Compass className="h-4 w-4" /> Contact support
          </Link>
        </div>
        <p className="mt-8 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <Search className="h-3.5 w-3.5" /> Tip: use the search bar in the header to find any product instantly.
        </p>
      </motion.div>
    </div>
  );
}
