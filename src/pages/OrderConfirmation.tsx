import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Package, Truck, MapPin, ArrowRight, ShoppingBag, Clock, Home } from 'lucide-react';
import { api } from '../lib/api';
import type { Order } from '../lib/types';
import { inr, formatDate } from '../lib/format';
import { PageLoader } from '../components/ui';

export default function OrderConfirmation() {
  const { orderNumber = '' } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ order: Order }>(`/orders/track/${encodeURIComponent(orderNumber)}`)
      .then((res) => {
        if (!cancelled) setOrder(res.order);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  if (loading) return <PageLoader label="Loading your order…" />;

  if (error || !order) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-lg font-bold text-navy-900 dark:text-white">We could not find that order</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{error || 'Please check your order history.'}</p>
        <Link to="/account" className="btn-primary mt-5">Go to my orders</Link>
      </div>
    );
  }

  const paid = order.payment.status === 'paid';

  return (
    <div className="container-page py-8">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="surface mx-auto max-w-2xl overflow-hidden">
        <div className="bg-navy-sheen px-6 py-8 text-center text-white">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/15 backdrop-blur">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold">Thank you for your order!</h1>
          <p className="mt-1 text-sm text-navy-100">
            Order <span className="font-extrabold text-white">{order.orderNumber}</span> has been placed on {formatDate(order.createdAt)}.
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide">
            {paid ? 'Payment received' : order.payment.method === 'cod' ? 'Cash on delivery' : 'Payment pending'}
          </p>
        </div>

        <div className="p-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <InfoTile icon={Package} label="Items" value={String(order.items.reduce((sum, item) => sum + item.qty, 0))} />
            <InfoTile icon={Truck} label="Status" value={order.status.replace(/_/g, ' ')} />
            <InfoTile icon={Clock} label="Total" value={inr(order.pricing.total)} />
          </div>

          <div className="mt-6 space-y-2.5">
            {order.items.map((item) => (
              <div key={item.productId} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5 dark:border-white/10">
                <img
                  src={item.image ?? '/products/placeholder.svg'}
                  alt={item.name}
                  className="h-12 w-12 rounded-lg object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                  }}
                />
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${item.slug}`} className="line-clamp-1 text-xs font-bold text-navy-900 hover:underline dark:text-white">
                    {item.name}
                  </Link>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Qty {item.qty} · {inr(item.price)}</p>
                </div>
                <p className="text-xs font-bold">{inr(item.price * item.qty)}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs dark:bg-white/5">
            <p className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5" /> Delivering to
            </p>
            <p className="mt-1.5 font-bold text-navy-900 dark:text-white">{order.customer.fullName} · {order.customer.mobile}</p>
            <p className="text-slate-600 dark:text-slate-300">
              {order.customer.address}, {order.customer.city}, {order.customer.state} — {order.customer.pincode}
            </p>
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm dark:border-white/10">
            <Row label="Subtotal" value={inr(order.pricing.subtotal)} />
            {order.pricing.discount > 0 && <Row label={`Coupon ${order.coupon?.code ?? ''}`} value={`−${inr(order.pricing.discount)}`} />}
            <Row label="Shipping" value={order.pricing.shipping === 0 ? 'FREE' : inr(order.pricing.shipping)} />
            <Row label="Total" value={inr(order.pricing.total)} bold />
          </div>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link to={`/orders/${order.orderNumber}`} className="btn-primary flex-1">
              Track this order <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/products" className="btn-ghost flex-1">
              <ShoppingBag className="h-4 w-4" /> Continue shopping
            </Link>
          </div>
          <Link to="/" className="mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy-700 dark:text-slate-400">
            <Home className="h-3.5 w-3.5" /> Back to home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

function InfoTile({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 p-3 text-center dark:border-white/10">
      <Icon className="mx-auto h-4 w-4 text-navy-600 dark:text-navy-300" />
      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="text-xs font-extrabold capitalize text-navy-900 dark:text-white">{value}</p>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'text-base font-extrabold text-navy-900 dark:text-white' : 'text-slate-600 dark:text-slate-300'}`}>
      <span>{label}</span>
      <span className={bold ? '' : 'font-bold'}>{value}</span>
    </div>
  );
}
