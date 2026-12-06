import { Router } from 'express';
import { getDb, mutate, newId, publicProduct } from '../store.js';
import { requireUser } from '../auth.js';
import { createLimiter } from '../auth.js';

const router = Router();
const reviewLimiter = createLimiter('review', 10, 10 * 60 * 1000);

const SORTS = new Set(['relevance', 'popularity', 'price-asc', 'price-desc', 'newest', 'rating', 'discount']);

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

router.get('/categories', (_req, res) => {
  const db = getDb();
  const categories = (db.categories || []).map((c) => {
    const items = db.products.filter((p) => p.active !== false && p.category === c.slug);
    return {
      ...c,
      count: items.length,
      image: items[0]?.images?.[0] || null,
      fromPrice: items.length ? Math.min(...items.map((p) => p.price)) : null,
    };
  });
  res.json({ categories });
});

router.get('/suggestions', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (q.length < 2) return res.json({ suggestions: [] });
  const db = getDb();
  const matches = db.products
    .filter((p) => p.active !== false)
    .filter((p) => `${p.name} ${p.brand} ${p.subcategory} ${p.category}`.toLowerCase().includes(q))
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      price: p.price,
      image: p.images?.[0] || null,
      rating: p.rating,
    }));
  res.json({ suggestions: matches });
});

router.get('/', (req, res) => {
  const db = getDb();
  const search = String(req.query.search || req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const brand = String(req.query.brand || '').trim().toLowerCase();
  const tag = String(req.query.tag || '').trim();
  const minPrice = num(req.query.minPrice, 0);
  const maxPrice = num(req.query.maxPrice, Number.MAX_SAFE_INTEGER);
  const minRating = num(req.query.minRating, 0);
  const sort = SORTS.has(String(req.query.sort)) ? String(req.query.sort) : 'relevance';
  const page = Math.max(1, Math.floor(num(req.query.page, 1)));
  const limit = Math.min(60, Math.max(1, Math.floor(num(req.query.limit, 12))));

  let items = db.products.filter((p) => p.active !== false);

  const ids = String(req.query.ids || '').trim();
  if (ids) {
    const wanted = new Set(ids.split(',').map((v) => v.trim()).filter(Boolean));
    items = items.filter((p) => wanted.has(p.id));
  }

  if (category && category !== 'all') items = items.filter((p) => p.category === category);
  if (brand) items = items.filter((p) => (p.brand || '').toLowerCase() === brand);
  if (tag === 'trending') items = items.filter((p) => p.trending);
  else if (tag === 'bestseller') items = items.filter((p) => p.bestseller);
  else if (tag === 'new') items = items.filter((p) => p.isNew);
  else if (tag === 'deals') items = items.filter((p) => p.discountPercent >= 45);
  if (search) {
    const terms = search.split(/\s+/).filter(Boolean);
    items = items.filter((p) => {
      const haystack = `${p.name} ${p.brand} ${p.subcategory} ${p.category} ${p.description}`.toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });
  }
  items = items.filter((p) => p.price >= minPrice && p.price <= maxPrice && p.rating >= minRating);

  const sorted = [...items];
  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
    case 'rating':
      sorted.sort((a, b) => b.rating - a.rating);
      break;
    case 'discount':
      sorted.sort((a, b) => b.discountPercent - a.discountPercent);
      break;
    case 'popularity':
      sorted.sort((a, b) => b.sold - a.sold);
      break;
    default:
      sorted.sort((a, b) => {
        const scoreA = (a.bestseller ? 2 : 0) + (a.trending ? 1 : 0) + a.rating / 5;
        const scoreB = (b.bestseller ? 2 : 0) + (b.trending ? 1 : 0) + b.rating / 5;
        return scoreB - scoreA;
      });
  }

  const total = sorted.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const pageItems = sorted.slice(start, start + limit);

  const all = db.products.filter((p) => p.active !== false);
  const facets = {
    categories: (db.categories || []).map((c) => ({
      slug: c.slug,
      name: c.name,
      count: all.filter((p) => p.category === c.slug).length,
    })),
    brands: [...new Set(all.map((p) => p.brand))].sort(),
    priceRange: {
      min: all.length ? Math.min(...all.map((p) => p.price)) : 0,
      max: all.length ? Math.max(...all.map((p) => p.price)) : 0,
    },
  };

  res.json({ items: pageItems.map(publicProduct), total, page, pages, limit, sort, facets });
});

router.get('/:slug', (req, res) => {
  const db = getDb();
  const product = db.products.find((p) => p.slug === req.params.slug && p.active !== false);
  if (!product) return res.status(404).json({ error: 'Product not found.', code: 'PRODUCT_NOT_FOUND' });
  const reviews = (db.reviews || [])
    .filter((r) => r.productId === product.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const related = db.products
    .filter((p) => p.active !== false && p.id !== product.id && p.category === product.category)
    .slice(0, 4)
    .map(publicProduct);
  const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviews.filter((r) => Math.round(r.rating) === stars).length,
  }));
  return res.json({ product: publicProduct(product), reviews, related, ratingBreakdown });
});

router.post('/:id/reviews', requireUser, reviewLimiter, (req, res) => {
  const rating = Math.round(Number(req.body?.rating));
  const title = String(req.body?.title || '').trim().slice(0, 120);
  const body = String(req.body?.body || '').trim().slice(0, 1200);
  if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Please choose a rating between 1 and 5 stars.' });
  if (body.length < 10) return res.status(400).json({ error: 'Please write at least 10 characters in your review.' });

  const db = getDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const already = (db.reviews || []).some((r) => r.productId === product.id && r.userId === req.user.id);
  if (already) return res.status(409).json({ error: 'You have already reviewed this product.' });

  const review = {
    id: newId('rev'),
    productId: product.id,
    userId: req.user.id,
    name: req.user.name || 'Verified customer',
    rating,
    title: title || 'Verified purchase review',
    body,
    verified: true,
    createdAt: new Date().toISOString(),
  };

  mutate((data) => {
    data.reviews.push(review);
    const target = data.products.find((p) => p.id === product.id);
    if (target) {
      const count = target.ratingCount || 0;
      const totalScore = (target.rating || 0) * count + rating;
      target.ratingCount = count + 1;
      target.rating = Math.round((totalScore / target.ratingCount) * 10) / 10;
    }
  });

  const reviews = getDb().reviews.filter((r) => r.productId === product.id);
  res.status(201).json({ review, reviews });
});

export default router;
