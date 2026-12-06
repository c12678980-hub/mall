import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Package, Truck, MapPin, X, ArrowLeft, FileText, CreditCard, Loader2, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api';
import type { Order } from '../lib/types';
import { inr, formatDate, orderStatusLabel, paymentStatusLabel } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { PageLoader, Badge } from '../components/ui';

type TrackResponse = { order: Order; flow: string[]; currentStep: number };

const STATUS_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  placed: FileText,
  confirmed: CheckCircle2,
  packed: Package,
  shipped: Truck,
  out_for_delivery: Truck,
  delivered: Check,
};

export default function OrderDetail() {
  const { orderNumber = '' } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<TrackResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get<TrackResponse>(`/orders/track/${encodeURIComponent(orderNumber)}`)
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [orderNumber]);

  const cancel = async () => {
    if (!data) return;
    setCancelling(true);
    try {
      await api.post(`/orders/${data.order.id}/cancel`, {});
      toast('Order cancelled. Refund (if any) will follow the original payment method.', 'success');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <PageLoader label="Loading order details…" />;
  if (error || !data) {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-lg font-bold">Order not found</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{error}</p>
        <Link to="/account" className="btn-primary mt-5">Back to my orders</Link>
      </div>
    );
  }

  const { order, flow, currentStep } = data;
  const cancellable = !['delivered', 'cancelled'].includes(order.status);

  return (
    <div className="container-page py-6">
      <Link to="/account" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-navy-700 dark:text-slate-400">
        <ArrowLeft className="h-3.5 w-3.5" /> My orders
      </Link>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="section-title">Order {order.orderNumber}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Placed on {formatDate(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={order.status === 'cancelled' ? 'red' : order.status === 'delivered' ? 'green' : 'navy'}>
            {orderStatusLabel(order.status)}
          </Badge>
          <Badge tone={order.payment.status === 'paid' ? 'green' : order.payment.status === 'failed' ? 'red' : 'slate'}>
            {paymentStatusLabel(order.payment.status)} · {order.payment.method === 'cod' ? 'COD' : 'Online'}
          </Badge>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {/* Timeline */}
          <section className="surface p-5">
            <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">Order tracking</h2>
            {order.status === 'cancelled' ? (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <X className="h-4 w-4" /> This order was cancelled.
              </div>
            ) : (
              <ol className="relative space-y-5 border-l-2 border-dashed border-slate-200 pl-6 dark:border-white/15">
                {flow.map((status, index) => {
                  const done = index <= currentStep;
                  const Icon = STATUS_ICONS[status] ?? Package;
                  const event = order.timeline.find((entry) => entry.status === status);
                  return (
                    <motion.li key={status} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.05 }} className="relative">
                      <span
                        className={`absolute -left-[35px] grid h-7 w-7 place-items-center rounded-full border-2 ${
                          done
                            ? 'border-navy-700 bg-navy-700 text-white dark:border-navy-400 dark:bg-navy-500'
                            : 'border-slate-200 bg-white text-slate-400 dark:border-white/15 dark:bg-navy-950'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <p className={`text-sm font-bold ${done ? 'text-navy-900 dark:text-white' : 'text-slate-400'}`}>{orderStatusLabel(status)}</p>
                      <p className="text-[11px] text-slate-400">{event ? formatDate(event.at) : done ? 'Completed' : 'Pending'}</p>
                    </motion.li>
                  );
                })}
              </ol>
            )}

            {cancellable && (
              <button type="button" onClick={cancel} disabled={cancelling} className="btn-ghost mt-5 text-xs text-rose-600 dark:text-rose-400">
                {cancelling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />} Cancel order
              </button>
            )}
          </section>

          {/* Items */}
          <section className="surface p-5">
            <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">Items</h2>
            <div className="space-y-2.5">
              {order.items.map((item) => (
                <div key={item.productId} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5 dark:border-white/10">
                  <img
                    src={item.image ?? '/products/placeholder.svg'}
                    alt={item.name}
                    className="h-14 w-14 rounded-lg object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/products/placeholder.svg';
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <Link to={`/product/${item.slug}`} className="line-clamp-2 text-xs font-bold text-navy-900 hover:underline dark:text-white">
                      {item.name}
                    </Link>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Qty {item.qty} · {inr(item.price)}</p>
                  </div>
                  <p className="text-sm font-bold">{inr(item.price * item.qty)}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="surface p-5">
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <MapPin className="h-4 w-4" /> Delivery address
            </h2>
            <p className="text-sm font-bold text-navy-900 dark:text-white">{order.customer.fullName}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{order.customer.mobile} · {order.customer.email}</p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {order.customer.address}
              {order.customer.landmark ? `, ${order.customer.landmark}` : ''}, {order.customer.city}, {order.customer.state} — {order.customer.pincode}
            </p>
            {order.customer.notes && <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500 dark:bg-white/5 dark:text-slate-400">Note: {order.customer.notes}</p>}
          </section>

          <section className="surface p-5">
            <h2 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <CreditCard className="h-4 w-4" /> Payment summary
            </h2>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-slate-600 dark:text-slate-300">Subtotal</span><span className="font-bold">{inr(order.pricing.subtotal)}</span></div>
              {order.pricing.discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Coupon {order.coupon?.code ? `(${order.coupon.code})` : ''}</span>
                  <span className="font-bold">−{inr(order.pricing.discount)}</span>
                </div>
              )}
              <div className="flex justify-between"><span className="text-slate-600 dark:text-slate-300">Shipping</span><span className="font-bold">{order.pricing.shipping === 0 ? 'FREE' : inr(order.pricing.shipping)}</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-extrabold dark:border-white/10">
                <span>Total</span>
                <span>{inr(order.pricing.total)}</span>
              </div>
            </div>
          </section>

          <section className="surface p-5">
            <h2 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">History</h2>
            <ul className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {order.timeline.map((event, i) => (
                <li key={`${event.status}-${i}`} className="flex justify-between gap-2">
                  <span className="font-semibold text-navy-800 dark:text-navy-200">{orderStatusLabel(event.status)}</span>
                  <span>{formatDate(event.at)}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
