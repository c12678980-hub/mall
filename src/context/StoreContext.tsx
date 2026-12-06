import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import { loadConfig } from '../lib/config';
import type { Product, StoreConfig } from '../lib/types';
import { useToast } from './ToastContext';

export type CartEntry = { product: Product; qty: number };

type StoreValue = {
  config: StoreConfig | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  cart: CartEntry[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: Product, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  wishlist: Product[];
  toggleWishlist: (product: Product) => void;
  isWishlisted: (productId: string) => boolean;
  compare: Product[];
  toggleCompare: (product: Product) => void;
  isCompared: (productId: string) => boolean;
  clearCompare: () => void;
  recentlyViewed: Product[];
  addRecentlyViewed: (product: Product) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

const KEYS = {
  cart: 'js_cart_v1',
  wishlist: 'js_wishlist_v1',
  compare: 'js_compare_v1',
  recent: 'js_recent_v1',
  theme: 'js_theme',
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be full or blocked */
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [config, setConfig] = useState<StoreConfig | null>(null);
  const [cart, setCart] = useState<CartEntry[]>(() => read<CartEntry[]>(KEYS.cart, []));
  const [wishlist, setWishlist] = useState<Product[]>(() => read<Product[]>(KEYS.wishlist, []));
  const [compare, setCompare] = useState<Product[]>(() => read<Product[]>(KEYS.compare, []));
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>(() => read<Product[]>(KEYS.recent, []));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = read<string>(KEYS.theme, '');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    loadConfig()
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    write(KEYS.theme, theme);
  }, [theme]);

  useEffect(() => write(KEYS.cart, cart), [cart]);
  useEffect(() => write(KEYS.wishlist, wishlist), [wishlist]);
  useEffect(() => write(KEYS.compare, compare), [compare]);
  useEffect(() => write(KEYS.recent, recentlyViewed), [recentlyViewed]);

  // Refresh cached cart snapshots once so prices/stock stay current.
  useEffect(() => {
    if (!cart.length) return;
    const ids = cart.map((entry) => entry.product.id).join(',');
    let cancelled = false;
    api
      .get<{ items: Product[] }>(`/products?ids=${encodeURIComponent(ids)}&limit=60`)
      .then(({ items }) => {
        if (cancelled) return;
        const map = new Map(items.map((p) => [p.id, p]));
        setCart((prev) =>
          prev
            .map((entry) => (map.has(entry.product.id) ? { product: map.get(entry.product.id)!, qty: entry.qty } : entry))
            .filter((entry) => entry.product.active !== false),
        );
      })
      .catch(() => {
        /* keep cached snapshots when offline */
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addToCart = useCallback(
    (product: Product, qty = 1) => {
      if (product.stock <= 0) {
        toast(`${product.name} is out of stock.`, 'error');
        return;
      }
      let limited = false;
      setCart((prev) => {
        const existing = prev.find((entry) => entry.product.id === product.id);
        if (existing) {
          const nextQty = Math.min(existing.qty + qty, product.stock);
          if (nextQty === existing.qty) limited = true;
          return prev.map((entry) => (entry.product.id === product.id ? { product, qty: nextQty } : entry));
        }
        const nextQty = Math.min(qty, product.stock);
        if (nextQty < qty) limited = true;
        return [...prev, { product, qty: nextQty }];
      });
      if (limited) toast(`Only ${product.stock} unit(s) available — cart updated.`, 'info');
      else toast(`${product.name} added to cart.`, 'success');
    },
    [toast],
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      setCart((prev) => prev.filter((entry) => entry.product.id !== productId));
      toast('Item removed from cart.', 'info');
    },
    [toast],
  );

  const updateQty = useCallback((productId: string, qty: number) => {
    setCart((prev) =>
      prev
        .map((entry) =>
          entry.product.id === productId
            ? { ...entry, qty: Math.max(0, Math.min(qty, entry.product.stock || qty)) }
            : entry,
        )
        .filter((entry) => entry.qty > 0),
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (product: Product) => {
      setWishlist((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        if (exists) {
          toast('Removed from wishlist.', 'info');
          return prev.filter((p) => p.id !== product.id);
        }
        toast('Saved to wishlist.', 'success');
        return [product, ...prev].slice(0, 40);
      });
    },
    [toast],
  );

  const isWishlisted = useCallback((productId: string) => wishlist.some((p) => p.id === productId), [wishlist]);

  const toggleCompare = useCallback(
    (product: Product) => {
      setCompare((prev) => {
        if (prev.some((p) => p.id === product.id)) {
          toast('Removed from comparison.', 'info');
          return prev.filter((p) => p.id !== product.id);
        }
        if (prev.length >= 4) {
          toast('You can compare up to 4 products at a time.', 'error');
          return prev;
        }
        toast(`${product.name} added to comparison.`, 'success');
        return [...prev, product];
      });
    },
    [toast],
  );

  const isCompared = useCallback((productId: string) => compare.some((p) => p.id === productId), [compare]);
  const clearCompare = useCallback(() => setCompare([]), []);

  const addRecentlyViewed = useCallback((product: Product) => {
    setRecentlyViewed((prev) => [product, ...prev.filter((p) => p.id !== product.id)].slice(0, 10));
  }, []);

  const cartCount = cart.reduce((sum, entry) => sum + entry.qty, 0);
  const cartSubtotal = cart.reduce((sum, entry) => sum + entry.product.price * entry.qty, 0);

  const value = useMemo<StoreValue>(
    () => ({
      config,
      theme,
      toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      removeFromCart,
      updateQty,
      clearCart,
      wishlist,
      toggleWishlist,
      isWishlisted,
      compare,
      toggleCompare,
      isCompared,
      clearCompare,
      recentlyViewed,
      addRecentlyViewed,
    }),
    [
      config,
      theme,
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      removeFromCart,
      updateQty,
      clearCart,
      wishlist,
      toggleWishlist,
      isWishlisted,
      compare,
      toggleCompare,
      isCompared,
      clearCompare,
      recentlyViewed,
      addRecentlyViewed,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
