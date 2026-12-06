import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Tag,
  Truck,
  User,
  Wallet,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Order } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { inr } from '../lib/format';
import { SectionHeading } from '../components/ui';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (response: unknown) => void) => void;
    };
  }
}

type Customer = {
  fullName: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string;
  notes: string;
};

type CouponValidation = {
  coupon: { code: string; description: string };
  discount: number;
  totals: { subtotal: number; discount: number; shipping: number; total: number };
};

type RazorpayOrder = {
  keyId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name?: string; email?: string; contact?: string };
};

const INDIAN_STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab', 'Rajasthan',
  'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other',
];

function loadRazorpay(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Unable to load the payment gateway.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpay = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Unable to load the payment gateway. Check your connection and retry.'));
    document.body.appendChild(script);
  });
}

export default function Checkout() {
  const { user, config, integrations, saveProfile } = useAuth();
  const { cart, cartSubtotal, clearCart } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();

  const freeAbove = config?.shipping.freeAbove ?? 999;
  const fee = config?.shipping.fee ?? 79;
  const methods = config?.paymentMethods ?? ['cod'];
  const razorpayAvailable = methods.includes('razorpay') && integrations.razorpay;

  const [customer, setCustomer] = useState<Customer>({
    fullName: user?.name ?? '',
    mobile: user?.phone?.replace(/^\+?91/, '') ?? '',
    email: user?.email ?? '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
    notes: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'razorpay'>('cod');
  const [saveAddress, setSaveAddress] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState('');
  const [code, setCode] = useState(() => sessionStorage.getItem('js_coupon_code') ?? '');
  const [applied, setApplied] = useState<CouponValidation | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem('js_coupon_code');
    if (!saved || cartSubtotal <= 0) return;
    api
      .post<CouponValidation>('/coupons/validate', { code: saved, subtotal: cartSubtotal })
      .then((res) => {
        setApplied(res);
        setCode(saved);
      })
      .catch(() => {
        setApplied(null);
        sessionStorage.removeItem('js_coupon_code');
      });
  }, [cartSubtotal]);

  useEffect(() => {
    if (cart.length === 0 && !submitting) navigate('/cart', { replace: true });
  }, [cart.length, submitting, navigate]);

  const discount = applied?.discount ?? 0;
  const shipping = cartSubtotal - discount >= freeAbove ? 0 : fee;
  const total = Math.max(0, cartSubtotal - discount) + shipping;

  const savedAddresses = useMemo(() => user?.addresses ?? [], [user]);

  const setField = (key: keyof Customer, value: string) => {
    setCustomer((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (customer.fullName.trim().length < 3) next.fullName = 'Enter your full name (at least 3 characters).';
    const digits = customer.mobile.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(digits)) next.mobile = 'Enter a valid 10-digit Indian mobile number.';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(customer.email.trim())) next.email = 'Enter a valid email address.';
    if (customer.address.trim().length < 10) next.address = 'Enter the full delivery address (house, street, area).';
    if (!customer.city.trim()) next.city = 'City is required.';
    if (!customer.state.trim()) next.state = 'State is required.';
    if (!/^\d{6}$/.test(customer.pincode.trim())) next.pincode = 'PIN code must be 6 digits.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const applyCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return;
    setCouponBusy(true);
    try {
      const res = await api.post<CouponValidation>('/coupons/validate', { code: code.trim(), subtotal: cartSubtotal });
      setApplied(res);
      sessionStorage.setItem('js_coupon_code', res.coupon.code);
      toast(`Coupon ${res.coupon.code} applied.`, 'success');
    } catch (err) {
      setApplied(null);
      sessionStorage.removeItem('js_coupon_code');
      toast((err as Error).message, 'error');
    } finally {
      setCouponBusy(false);
    }
  };

  const removeCoupon = () => {
    setApplied(null);
    setCode('');
    sessionStorage.removeItem('js_coupon_code');
    toast('Coupon removed.', 'info');
  };

  const persistAddress = async () => {
    if (!saveAddress || !user) return;
    const exists = savedAddresses.some(
      (a) =>
        a.address.trim().toLowerCase() === customer.address.trim().toLowerCase() &&
        a.pincode === customer.pincode.trim(),
    );
    if (exists) return;
    try {
      await saveProfile({
        addresses: [
          {
            id: `addr_${Date.now()}`,
            label: 'Delivery',
            fullName: customer.fullName.trim(),
            mobile: customer.mobile.replace(/\D/g, '').slice(-10),
            address: customer.address.trim(),
            city: customer.city.trim(),
            state: customer.state.trim(),
            pincode: customer.pincode.trim(),
            landmark: customer.landmark.trim(),
          },
          ...savedAddresses,
        ].slice(0, 6),
      });
    } catch {
      /* address book is a convenience; the order is already placed */
    }
  };

  const placeOrder = async () => {
    if (!validate()) {
      toast('Please fix the highlighted delivery details.', 'error');
      document.getElementById('checkout-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (cart.length === 0) return;

    setSubmitting(true);
    setStage('Creating your order…');
    try {
      const payload = {
        items: cart.map((entry) => ({ productId: entry.product.id, qty: entry.qty })),
        customer: {
          fullName: customer.fullName.trim(),
          mobile: customer.mobile.replace(/\D/g, '').slice(-10),
          email: customer.email.trim(),
          address: customer.address.trim(),
          city: customer.city.trim(),
          state: customer.state.trim(),
          pincode: customer.pincode.trim(),
          landmark: customer.landmark.trim(),
          notes: customer.notes.trim(),
        },
        paymentMethod,
        couponCode: applied?.coupon.code ?? null,
      };

      const { order } = await api.post<{ order: Order }>('/orders', payload);

      if (paymentMethod === 'cod') {
        await persistAddress();
        clearCart();
        sessionStorage.removeItem('js_coupon_code');
        toast(`Order ${order.orderNumber} placed successfully.`, 'success');
        navigate(`/order-confirmation/${order.orderNumber}`, { replace: true });
        return;
      }

      setStage('Opening the secure payment window…');
      const rzOrder = await api.post<RazorpayOrder>('/payments/razorpay/order', { orderId: order.id });
      await loadRazorpay();
      if (!window.Razorpay) throw new Error('Payment gateway is unavailable right now. Try Cash on Delivery.');

      const gateway = new window.Razorpay({
        key: rzOrder.keyId,
        amount: rzOrder.amount,
        currency: rzOrder.currency,
        name: rzOrder.name,
        description: rzOrder.description,
        order_id: rzOrder.razorpayOrderId,
        prefill: rzOrder.prefill,
        theme: { color: '#1e3a8a' },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setStage('');
            toast(`Payment cancelled. Order ${order.orderNumber} is saved with payment pending.`, 'info');
            navigate(`/orders/${order.orderNumber}`);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          setStage('Verifying payment with Razorpay…');
          try {
            await api.post('/payments/razorpay/verify', {
              orderId: order.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await persistAddress();
            clearCart();
            sessionStorage.removeItem('js_coupon_code');
            toast('Payment verified. Your order is confirmed.', 'success');
            navigate(`/order-confirmation/${order.orderNumber}`, { replace: true });
          } catch (err) {
            toast((err as Error).message, 'error');
            navigate(`/orders/${order.orderNumber}`);
          } finally {
            setSubmitting(false);
            setStage('');
          }
        },
      });

      gateway.on('payment.failed', (response: unknown) => {
        const description =
          (response as { error?: { description?: string } })?.error?.description ?? 'The payment did not go through.';
        toast(description, 'error');
        setSubmitting(false);
        setStage('');
      });

      gateway.open();
    } catch (err) {
      toast((err as Error).message, 'error');
      setSubmitting(false);
      setStage('');
    }
  };

  if (cart.length === 0) return null;

  return (
    <div className="container-page py-6">
      <nav className="mb-5 flex items-center gap-1 text-xs font-semibold text-slate-400" aria-label="Breadcrumb">
        <Link to="/cart" className="hover:text-navy-700 dark:hover:text-navy-200">Cart</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-navy-800 dark:text-white">Checkout</span>
      </nav>

      <SectionHeading eyebrow="Almost there" title="Secure checkout" subtitle="Delivery details, payment and order review in one step." />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4" id="checkout-form">
          {/* Saved addresses */}
          {savedAddresses.length > 0 && (
            <section className="surface p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <MapPin className="h-4 w-4" /> Saved addresses
              </h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {savedAddresses.map((address) => (
                  <button
                    key={address.id}
                    type="button"
                    onClick={() => {
                      setCustomer((prev) => ({
                        ...prev,
                        fullName: address.fullName,
                        mobile: address.mobile,
                        address: address.address,
                        city: address.city,
                        state: address.state,
                        pincode: address.pincode,
                        landmark: address.landmark ?? '',
                      }));
                      setErrors({});
                      toast('Address applied.', 'info');
                    }}
                    className="rounded-xl border border-slate-200 p-3 text-left text-xs transition hover:border-navy-400 hover:bg-navy-50/60 dark:border-white/10 dark:hover:border-navy-400/60 dark:hover:bg-white/5"
                  >
                    <p className="font-bold text-navy-900 dark:text-white">{address.fullName} · {address.mobile}</p>
                    <p className="mt-1 line-clamp-2 text-slate-500 dark:text-slate-400">
                      {address.address}, {address.city}, {address.state} — {address.pincode}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Customer details */}
          <section className="surface p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <User className="h-4 w-4" /> Delivery details
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" error={errors.fullName}>
                <input value={customer.fullName} onChange={(e) => setField('fullName', e.target.value)} className="field" placeholder="Jitendra Kumar" autoComplete="name" />
              </Field>
              <Field label="Mobile number" error={errors.mobile}>
                <input value={customer.mobile} onChange={(e) => setField('mobile', e.target.value)} className="field" placeholder="9876543210" inputMode="numeric" autoComplete="tel" />
              </Field>
              <Field label="Email" error={errors.email} className="sm:col-span-2">
                <input value={customer.email} onChange={(e) => setField('email', e.target.value)} className="field" placeholder="you@example.com" type="email" autoComplete="email" />
              </Field>
              <Field label="Delivery address" error={errors.address} className="sm:col-span-2">
                <textarea value={customer.address} onChange={(e) => setField('address', e.target.value)} rows={2} className="field resize-none" placeholder="House / flat, building, street, area" autoComplete="street-address" />
              </Field>
              <Field label="City" error={errors.city}>
                <input value={customer.city} onChange={(e) => setField('city', e.target.value)} className="field" placeholder="Mumbai" autoComplete="address-level2" />
              </Field>
              <Field label="State" error={errors.state}>
                <select value={customer.state} onChange={(e) => setField('state', e.target.value)} className="field">
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((state) => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </select>
              </Field>
              <Field label="PIN code" error={errors.pincode}>
                <input value={customer.pincode} onChange={(e) => setField('pincode', e.target.value)} className="field" placeholder="400001" inputMode="numeric" maxLength={6} autoComplete="postal-code" />
              </Field>
              <Field label="Landmark (optional)">
                <input value={customer.landmark} onChange={(e) => setField('landmark', e.target.value)} className="field" placeholder="Near city mall" />
              </Field>
              <Field label="Delivery instructions (optional)" className="sm:col-span-2">
                <input value={customer.notes} onChange={(e) => setField('notes', e.target.value)} className="field" placeholder="Call before delivery" />
              </Field>
            </div>
            <label className="mt-4 flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-navy-700 focus:ring-navy-500" />
              Save this address to my account
            </label>
          </section>

          {/* Payment */}
          <section className="surface p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Wallet className="h-4 w-4" /> Payment method
            </h2>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cod')}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition ${paymentMethod === 'cod' ? 'border-navy-600 bg-navy-50 dark:border-navy-400/70 dark:bg-white/5' : 'border-slate-200 hover:border-slate-300 dark:border-white/10'}`}
                aria-pressed={paymentMethod === 'cod'}
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <Truck className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-navy-900 dark:text-white">Cash on Delivery</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">Pay in cash when your order arrives</span>
                  </span>
                </span>
                {paymentMethod === 'cod' && <Check className="h-4 w-4 text-navy-700 dark:text-navy-300" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!razorpayAvailable) return;
                  setPaymentMethod('razorpay');
                }}
                disabled={!razorpayAvailable}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${paymentMethod === 'razorpay' ? 'border-navy-600 bg-navy-50 dark:border-navy-400/70 dark:bg-white/5' : 'border-slate-200 hover:border-slate-300 dark:border-white/10'}`}
                aria-pressed={paymentMethod === 'razorpay'}
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-navy-100 text-navy-700 dark:bg-white/10 dark:text-navy-200">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-navy-900 dark:text-white">Pay online — Razorpay</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {razorpayAvailable
                        ? 'UPI, cards, netbanking and wallets · signature verified on the server'
                        : 'Not configured yet — add Razorpay keys to enable online payment'}
                    </span>
                  </span>
                </span>
                {paymentMethod === 'razorpay' && <Check className="h-4 w-4 text-navy-700 dark:text-navy-300" />}
              </button>
            </div>

            {paymentMethod === 'razorpay' && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Your order is only marked as paid after Razorpay's signature is verified on our server. No payment success is shown without verification.
              </p>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <div className="surface p-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">Order summary</h2>
            <div className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.map(({ product, qty }) => (
                <div key={product.id} className="flex items-center gap-3">
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-xs font-bold text-navy-900 dark:text-white">{product.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Qty {qty}</p>
                  </div>
                  <p className="text-xs font-bold">{inr(product.price * qty)}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-white/10">
              {applied ? (
                <div className="mb-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300">
                    <Tag className="h-3.5 w-3.5" /> {applied.coupon.code} · −{inr(applied.discount)}
                  </span>
                  <button type="button" onClick={removeCoupon} aria-label="Remove coupon" className="text-emerald-700 dark:text-emerald-300">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <form onSubmit={applyCoupon} className="mb-3 flex gap-2">
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Coupon code"
                    aria-label="Coupon code"
                    className="field h-9 flex-1 text-xs font-bold uppercase tracking-wide"
                  />
                  <button type="submit" disabled={couponBusy} className="btn-ghost h-9 px-3 text-xs">
                    {couponBusy ? '…' : 'Apply'}
                  </button>
                </form>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Subtotal</span>
                  <span className="font-bold">{inr(cartSubtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Coupon discount</span>
                    <span className="font-bold">−{inr(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-300">Shipping</span>
                  <span className="font-bold">{shipping === 0 ? 'FREE' : inr(shipping)}</span>
                </div>
                <div className="flex items-baseline justify-between border-t border-slate-100 pt-2.5 dark:border-white/10">
                  <span className="font-extrabold">Total payable</span>
                  <span className="text-xl font-extrabold text-navy-900 dark:text-white">{inr(total)}</span>
                </div>
              </div>

              <button type="button" onClick={placeOrder} disabled={submitting} className="btn-primary mt-4 w-full py-3">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> {stage || 'Processing…'}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" /> {paymentMethod === 'cod' ? `Place order · ${inr(total)}` : `Pay ${inr(total)} securely`}
                  </>
                )}
              </button>

              <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5" /> Server-side validation on every order
              </p>
            </div>
          </div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="surface p-4 text-[11px] text-slate-500 dark:text-slate-400">
            <p className="font-bold text-navy-900 dark:text-white">Need help?</p>
            <p className="mt-1">Write to {config?.brand.supportEmail ?? 'support@jitendrastore.in'} or call {config?.brand.supportPhone ?? '+91 90000 00000'}.</p>
          </motion.div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  error,
  className,
  children,
}: {
  label: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className ?? ''}`}>
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</span>
      {children}
      {error && <span className="mt-1 block text-[11px] font-semibold text-rose-600 dark:text-rose-400">{error}</span>}
    </label>
  );
}
