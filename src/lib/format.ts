export function inr(value: number | null | undefined): string {
  const amount = Number(value) || 0;
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function orderStatusLabel(status: string): string {
  const map: Record<string, string> = {
    placed: 'Order placed',
    confirmed: 'Confirmed',
    packed: 'Packed',
    shipped: 'Shipped',
    out_for_delivery: 'Out for delivery',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };
  return map[status] || status;
}

export function paymentStatusLabel(status: string): string {
  const map: Record<string, string> = {
    cod_pending: 'Cash on delivery',
    cod_collected: 'Paid (cash)',
    paid: 'Paid online',
    pending: 'Payment pending',
    awaiting_payment: 'Awaiting payment',
    failed: 'Payment failed',
    refund_pending: 'Refund pending',
  };
  return map[status] || status;
}

export function starString(rating: number): string {
  return Number(rating || 0).toFixed(1);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
