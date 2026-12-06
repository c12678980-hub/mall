import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  MapPin,
  Mail,
  Phone,
  Clock,
  ShieldCheck,
  Truck,
  RotateCcw,
  CreditCard,
  HelpCircle,
  ChevronDown,
  Sparkles,
  Award,
  Users,
  Package,
} from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';

type Page = 'about' | 'contact' | 'privacy' | 'terms' | 'faq';

const FAQS = [
  {
    q: 'How long does delivery take?',
    a: 'Metro cities receive orders in 2–3 working days. Other serviceable PIN codes take 3–6 working days. Every order shows a live tracking timeline from your account dashboard.',
  },
  {
    q: 'Which payment methods can I use?',
    a: 'Cash on Delivery is available across India. Online payment is processed by Razorpay, and an order is only marked paid after the server verifies the gateway signature — we never show a fake success screen.',
  },
  {
    q: 'How do I track my order?',
    a: 'Open My Account → My Orders and select the order. You will see placed, confirmed, packed, shipped, out for delivery and delivered milestones with timestamps.',
  },
  {
    q: 'Can I cancel an order?',
    a: 'You can cancel while the order is placed, confirmed or packed. Stock is returned to inventory automatically and prepaid amounts move to refund-pending status.',
  },
  {
    q: 'What is the return policy?',
    a: 'Most products carry a 7-day replacement window for manufacturing defects. Raise a request from the contact page with your order number and photos of the item.',
  },
  {
    q: 'How do coupons work?',
    a: 'Enter a coupon code in the cart. The discount is recalculated on the server at checkout, so the total you pay always matches the validated coupon rules.',
  },
  {
    q: 'Is my account data safe?',
    a: 'Passwords are hashed with scrypt, sessions use signed HTTP-only cookies, and admin routes require a separate server-side credential check. Phone and Google sign-in are verified by Firebase when configured.',
  },
  {
    q: 'Do you deliver outside India?',
    a: 'Currently JITENDRA STORE ships within India. Prices are in Indian Rupees and include GST where applicable.',
  },
];

export default function StaticPages({ page }: { page: Page }) {
  if (page === 'contact') return <Contact />;
  if (page === 'faq') return <Faq />;
  if (page === 'privacy') return <Legal title="Privacy Policy" />;
  if (page === 'terms') return <Legal title="Terms &amp; Conditions" />;
  return <About />;
}

function Shell({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="container-page py-10">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-navy-500 dark:text-navy-300">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{subtitle}</p>}
        <div className="mt-6 space-y-6">{children}</div>
      </motion.div>
    </div>
  );
}

function About() {
  return (
    <Shell
      eyebrow="About us"
      title="Premium shopping, built on trust."
      subtitle="JITENDRA STORE is an India-first online shopping destination for electronics, fashion, accessories and home essentials. We curate a focused catalogue, verify every order end-to-end and keep pricing honest."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Package, label: '20+ curated products', value: '4 categories' },
          { icon: Truck, label: 'Free delivery', value: 'on orders above ₹999' },
          { icon: Award, label: 'Verified reviews', value: 'from real buyers' },
        ].map((item) => (
          <div key={item.label} className="surface p-4">
            <item.icon className="h-5 w-5 text-navy-700 dark:text-gold-300" />
            <p className="mt-2 text-sm font-extrabold text-navy-900 dark:text-white">{item.label}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="surface p-5">
        <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">Why shoppers choose us</h2>
        <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
          <li className="flex gap-2"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold-500" /> A catalogue we actually maintain — no dead listings, no fake discounts. Every product page shows MRP, selling price and the exact percentage saved.</li>
          <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> Server-verified payments. Online payments are confirmed only after a signature check against the gateway secret.</li>
          <li className="flex gap-2"><RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-navy-600 dark:text-navy-300" /> Transparent cancellations. Stock is restored and refunds are flagged for processing the moment an order is cancelled.</li>
          <li className="flex gap-2"><Users className="mt-0.5 h-4 w-4 shrink-0 text-navy-600 dark:text-navy-300" /> Real support. Messages sent from the contact page land in the administrator dashboard.</li>
        </ul>
      </div>

      <div className="surface p-5">
        <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">How we work</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Orders are validated against live stock, coupons are recalculated server-side, and every status change is appended to an
          audit timeline visible to both you and the store team. The storefront is built with React and TypeScript, served by an
          Express API with hardened sessions and rate-limited authentication endpoints.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          JITENDRA STORE is owned and operated by Jitendra. Questions, wholesale enquiries and partnership requests are welcome
          through the contact page.
        </p>
      </div>
    </Shell>
  );
}

function Contact() {
  const { toast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/contact', form);
      setSent(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
      toast('Message sent. Our team will respond within 24 hours.', 'success');
    } catch (err) {
      toast((err as Error).message || 'Could not send your message.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell eyebrow="Contact" title="Talk to us" subtitle="Order issues, returns, bulk orders or feedback — send a message and our team will get back within one business day.">
      <div className="grid gap-4 md:grid-cols-[1fr_1.3fr]">
        <div className="space-y-3">
          {[
            { icon: Mail, label: 'Email', value: 'support@jitendrastore.in' },
            { icon: Phone, label: 'Phone', value: '+91 98765 43210' },
            { icon: MapPin, label: 'Address', value: 'JITENDRA STORE, Ring Road, Surat, Gujarat 395002, India' },
            { icon: Clock, label: 'Support hours', value: 'Mon–Sat, 9:30 AM – 7:00 PM IST' },
          ].map((item) => (
            <div key={item.label} className="surface flex items-start gap-3 p-4">
              <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-navy-700 dark:text-gold-300" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
                <p className="text-xs font-semibold text-navy-900 dark:text-white">{item.value}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="surface space-y-3 p-5">
          {sent && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              Thanks! Your message is with our support team.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Name</span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="field" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Email</span>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="field" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Mobile (optional)</span>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="field" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Subject</span>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="field" placeholder="Order / return / general" />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Message</span>
            <textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="field resize-none" />
          </label>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? 'Sending…' : 'Send message'}
          </button>
          <p className="text-[10px] text-slate-400">Include your order number (JS-…) for faster help with an existing order.</p>
        </form>
      </div>
    </Shell>
  );
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Shell eyebrow="Support" title="Frequently asked questions" subtitle="Everything about delivery, payments, returns and account security.">
      <div className="space-y-2">
        {FAQS.map((faq, index) => (
          <div key={faq.q} className="surface overflow-hidden">
            <button
              type="button"
              onClick={() => setOpen(open === index ? null : index)}
              className="flex w-full items-center justify-between gap-3 p-4 text-left"
              aria-expanded={open === index}
            >
              <span className="flex items-center gap-2 text-sm font-extrabold text-navy-900 dark:text-white">
                <HelpCircle className="h-4 w-4 shrink-0 text-navy-600 dark:text-gold-300" /> {faq.q}
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open === index ? 'rotate-180' : ''}`} />
            </button>
            {open === index && <p className="border-t border-slate-100 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:text-slate-300">{faq.a}</p>}
          </div>
        ))}
      </div>
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Still need help? Our support team replies within a day.</p>
        <Link to="/contact" className="btn-primary text-xs">Contact support</Link>
      </div>
    </Shell>
  );
}

function Legal({ title }: { title: string }) {
  const isPrivacy = title.startsWith('Privacy');
  return (
    <Shell eyebrow="Legal" title={title.replace('&amp;', '&')} subtitle="Last updated 6 December 2026.">
      <div className="surface space-y-5 p-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {isPrivacy ? (
          <>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Information we collect</h2>
              <p>Name, email, mobile number, delivery addresses and order history. Payment card details are never stored on our servers — online payments are handled by Razorpay, a PCI-DSS compliant gateway.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">How we use it</h2>
              <p>To create your account, process and deliver orders, provide support, prevent fraud and send transactional updates. Marketing emails are only sent if you subscribe to the newsletter, and every email includes an unsubscribe option.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Cookies and sessions</h2>
              <p>We use a signed HTTP-only session cookie to keep you signed in and to protect administrator routes. Cart and wishlist data is stored locally in your browser so it survives a refresh.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Authentication providers</h2>
              <p>When Firebase is configured, Google sign-in and phone OTP verification are performed by Firebase Authentication. We receive a verified identity token, not your Google password.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Your rights</h2>
              <p>You may request access, correction or deletion of your personal data by writing to support@jitendrastore.in. Order records may be retained where required by tax and accounting law.</p>
            </section>
          </>
        ) : (
          <>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Use of the store</h2>
              <p>By placing an order you confirm the information you provide is accurate and that you are authorised to use the selected payment method. We may cancel orders that appear fraudulent or where stock is unavailable, and any captured amount is refunded.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Pricing and availability</h2>
              <p>All prices are in Indian Rupees and include applicable taxes. Discounts are calculated server-side at checkout. In the rare case of a pricing error, we will contact you before shipping and offer a full refund.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Shipping and delivery</h2>
              <p>Delivery estimates are indicative. Free shipping applies to orders of ₹999 or more; otherwise a flat ₹79 fee applies. Risk passes to you on delivery.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Cancellations, returns and refunds</h2>
              <p>Orders may be cancelled before dispatch. Refunds for prepaid orders are initiated within 3 business days and credited by your bank within 5–7 business days. Replacement requests for defective items must be raised within 7 days of delivery.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Accounts and administrator access</h2>
              <p>You are responsible for keeping your credentials confidential. Administrator access is restricted to authorised staff and is verified against server-side credentials; unauthorised attempts are rate limited and logged.</p>
            </section>
            <section>
              <h2 className="mb-1.5 text-base font-extrabold text-navy-900 dark:text-white">Governing law</h2>
              <p>These terms are governed by the laws of India, with exclusive jurisdiction of the courts of Surat, Gujarat.</p>
            </section>
          </>
        )}
        <p className="border-t border-slate-100 pt-4 text-[11px] text-slate-400 dark:border-white/10">
          © 2026 JITENDRA STORE. All Rights Reserved. Owned by Jitendra.
        </p>
      </div>
    </Shell>
  );
}
