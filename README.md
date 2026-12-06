# JITENDRA STORE

**Your Trusted Online Shopping Destination.**

A complete, working e-commerce platform: premium storefront, real cart and checkout,
customer accounts, order tracking, coupon engine, reviews, wishlist, comparison, and a
protected admin dashboard with product / order / customer management.

Live app: **https://mdav56zqph.dev.onappjet.com**

© 2026 JITENDRA STORE. All Rights Reserved. Owned by Jitendra.

---

## 1. What actually works

| Area | Behaviour |
| --- | --- |
| Catalogue | 20+ seeded products across Electronics, Fashion, Accessories, Home & Lifestyle, each with images, MRP, discount %, rating, stock |
| Search & filters | Live search with suggestions, category / brand / price / rating filters, sort by price (both ways), popularity, newest, discount, pagination |
| Product page | Gallery, specs, delivery PIN check, rating breakdown, reviews (signed-in customers can post one) |
| Cart | Add / remove / change quantity, persistent across refresh, live subtotal, discount, shipping, total |
| Coupons | Server-validated codes with real discount arithmetic (invalid or expired codes are rejected) |
| Checkout | Address form with server-side validation, saved addresses, COD, or Razorpay online payment verified by signature |
| Orders | Order number, confirmation page, history, tracking timeline, cancellation with stock restore |
| Accounts | Register / sign in / sign out, profile, addresses, wishlist, recently viewed |
| Admin | Separate login, dashboard KPIs, product CRUD with image upload, order status updates, customer list, contact messages |
| Extras | Dark mode, wishlist, product comparison, recently viewed, newsletter, contact form, PWA install, toasts, 404 page |

No payment is ever marked successful without a verified gateway signature, and no login is
simulated — when a provider is not configured the UI says so instead of faking success.

## 2. Tech stack

- **Client:** React 18 + TypeScript + Vite 7, Tailwind CSS 3, Framer Motion, Lucide icons
- **Server:** Node.js + Express 4, session cookies, scrypt password hashing
- **Database:** JSON document store at `data/db.json` (auto-seeded on first boot)
- **Auth:** email/password sessions out of the box; Firebase (Google + phone OTP) when configured
- **Payments:** Razorpay (order creation + signature verification) when configured

```
server/          Express API, auth, pricing, seed data, routes/
src/             React client (pages, components, contexts, lib)
tests/           End-to-end API workflow test (62 checks)
public/          PWA manifest, service worker, product images
```

## 3. Run locally

```bash
npm install
cp .env.example .env      # optional: fill in the providers you want
npm run dev:server        # API on http://localhost:3000
npm run dev               # Vite dev server on http://localhost:5173
```

Production-style run:

```bash
npm run build   # builds dist/
npm start       # Express serves dist/ + /api on $PORT (default 3000)
```

## 4. Environment variables

All providers are optional; the store boots and sells with COD and email/password accounts
without any of them. Add the same names in **Settings → Environment variables** when deployed.

| Variable | Purpose |
| --- | --- |
| `ADMIN_USERNAME` | Admin login username (default `jitendra`) |
| `ADMIN_PASSWORD` | **Required for the admin dashboard.** Minimum 8 characters, never sent to the browser |
| `DATA_DIR` | Where `db.json` lives (default `./data`) |
| `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_STORAGE_BUCKET` | Server-side Firebase ID-token verification |
| `VITE_FIREBASE_*` (same six) | Inlined into the client at build time for Google / phone sign-in |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Online payments |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Optional server-side SMS delivery |
| `SUPPORT_EMAIL`, `SUPPORT_PHONE` | Footer contact details |

## 5. Firebase setup (Google sign-in and phone OTP)

1. Create a project at <https://console.firebase.google.com>.
2. **Authentication → Sign-in method**: enable **Google** and **Phone**.
3. **Authentication → Settings → Authorized domains**: add your deployed domain
   (`mdav56zqph.dev.onappjet.com`) and `localhost` for development.
4. **Project settings → Your apps → Web app**: copy the config values into the six
   `VITE_FIREBASE_*` variables (browser) and the six `FIREBASE_*` variables (server).
5. Rebuild so the `VITE_` values are compiled into the bundle.
6. For phone OTP testing, add test numbers under **Phone numbers for testing** — Firebase
   does not send real SMS to arbitrary numbers without billing enabled.

The server verifies every ID token against Firebase's public keys before creating a session;
it never trusts a user id supplied by the browser.

## 6. Razorpay setup (online payments)

1. Create an account at <https://dashboard.razorpay.com> and stay in **Test mode** first.
2. **Settings → API keys → Generate key**: put the key id and secret in
   `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`.
3. Checkout flow: the server creates the Razorpay order for the stored order total, the
   browser opens Razorpay Checkout, and the server verifies `razorpay_signature`
   (HMAC-SHA256 of `order_id|payment_id`) before marking the order paid.
4. Until keys are present, online payment is refused with a clear message and COD remains
   available — no fake "payment successful" screen exists.
5. Switch to live keys only after completing KYC.

## 7. Admin dashboard

- URL: `/admin/login`
- Username: `ADMIN_USERNAME` (default `jitendra`)
- Password: `ADMIN_PASSWORD`

Sessions are httpOnly cookies with a hashed server-side token, login attempts are rate
limited, and every admin API route re-checks the session — the client-side route guard is
only a convenience. Log out from the dashboard header when finished.

## 8. Data and persistence

The store uses a single JSON file (`data/db.json`) that is seeded with the demo catalogue,
coupons and sample reviews on first boot. It is simple, dependency-free and easy to inspect,
but it is **container-local**: on a host without a persistent disk the file resets when the
app is redeployed. For production, move the store to a managed database (PostgreSQL/MySQL/
Firestore) or attach a persistent disk (AppJet Starter/Pro plans include persistent disks).

## 9. Tests

```bash
npm test                        # 62 end-to-end API checks (boots the real server on a temp DB)
npm run typecheck               # TypeScript
npm run build                   # production bundle
```

The workflow test covers catalogue seeding, search/filter/sort/pagination, coupons,
registration and session cookies, guest rejection, COD orders with totals arithmetic, PIN
validation, the "no Razorpay keys" refusal, order history, tracking, persistence, hashed
passwords, stock decrement, admin authorization, admin login, order status updates,
product create/update/delete, customers, newsletter and contact validation.

## 10. Deployment

The repository ships an Alpine-based `Dockerfile` (Node 26, non-root user 10001, `npm start`,
`EXPOSE 3000`). The server binds `0.0.0.0:$PORT`, so any container host works.

Deployed through AppJet: the app is built from the `appjet` branch and served on port 3000.
Set the environment variables from section 4 in **Settings → Environment variables**, then
redeploy so the `VITE_` values are baked into the bundle.

## 11. Security notes

- Passwords hashed with scrypt and per-user salts; sessions stored as hashes, httpOnly cookies
- Rate limiting on login, OTP, orders and reviews
- Server-side validation of every order, coupon, address and product payload
- Security headers (CSP, nosniff, frame options, referrer policy) on all responses
- Admin authorization enforced per request, not by hiding UI
- Dependency audit: 0 known high/critical advisories at the last scan
