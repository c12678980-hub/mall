import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Star, StarHalf, Loader2, ChevronLeft, ChevronRight, PackageOpen } from 'lucide-react';
import { cn } from '../lib/format';

export function Rating({ value, count, size = 14 }: { value: number; count?: number; size?: number }) {
  const rounded = Math.round((value || 0) * 2) / 2;
  const full = Math.floor(rounded);
  const half = rounded - full >= 0.5;
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Rated ${value} out of 5`}>
      <span className="inline-flex items-center">
        {[1, 2, 3, 4, 5].map((i) => {
          const filled = i <= full;
          const isHalf = !filled && half && i === full + 1;
          return (
            <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
              <Star size={size} className="absolute inset-0 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
              {(filled || isHalf) && (
                <span className="absolute inset-0 overflow-hidden" style={{ width: isHalf ? size / 2 : size }}>
                  <Star size={size} className="text-amber-400" fill="currentColor" strokeWidth={0} />
                </span>
              )}
            </span>
          );
        })}
      </span>
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{Number(value || 0).toFixed(1)}</span>
      {count !== undefined && <span className="text-xs text-slate-400">({count.toLocaleString('en-IN')})</span>}
    </span>
  );
}

export function RatingPill({ value, count }: { value: number; count: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
      {Number(value || 0).toFixed(1)}
      <Star size={9} fill="currentColor" strokeWidth={0} />
      {count > 0 && <span className="font-medium text-emerald-100">({count})</span>}
    </span>
  );
}

const TONES = {
  navy: 'bg-navy-100 text-navy-800 dark:bg-navy-500/20 dark:text-navy-200',
  gold: 'bg-amber-100 text-amber-900 dark:bg-amber-400/20 dark:text-amber-200',
  green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200',
  red: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
  slate: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200',
};

export function Badge({ children, tone = 'navy', className }: { children: ReactNode; tone?: keyof typeof TONES; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide', TONES[tone], className)}>
      {children}
    </span>
  );
}

export function Spinner({ label, className }: { label?: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400', className)}>
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </span>
  );
}

export function PageLoader({ label = 'Loading JITENDRA STORE…' }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite">
      <div className="relative">
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-navy-700 to-navy-500 shadow-glow" />
        <Loader2 className="absolute inset-0 m-auto h-7 w-7 animate-spin text-white" />
      </div>
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
  icon: Icon = PackageOpen,
}: {
  title: string;
  message: string;
  action?: ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="surface flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="rounded-2xl bg-navy-50 p-4 text-navy-600 dark:bg-white/5 dark:text-navy-300">
        <Icon className="h-8 w-8" />
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">{message}</p>
      {action}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-navy-500 dark:text-navy-300">{eyebrow}</p>}
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  const numbers: number[] = [];
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  for (let i = start; i < start + 5 && i <= pages; i += 1) numbers.push(i);
  return (
    <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
      <button
        type="button"
        className="btn-ghost h-9 w-9 p-0"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      {numbers.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-current={n === page ? 'page' : undefined}
          className={cn('h-9 min-w-9 rounded-lg px-3 text-sm font-semibold transition', n === page ? 'bg-navy-700 text-white shadow-glow' : 'bg-white text-slate-600 hover:bg-navy-50 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10')}
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        className="btn-ghost h-9 w-9 p-0"
        onClick={() => onChange(page + 1)}
        disabled={page >= pages}
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}

export function ProductSkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="surface overflow-hidden p-3">
          <div className="skeleton mb-3 aspect-square w-full" />
          <div className="skeleton mb-2 h-3 w-3/4" />
          <div className="skeleton mb-2 h-3 w-1/2" />
          <div className="skeleton h-5 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function Countdown({ to, className }: { to: string; className?: string }) {
  const [remaining, setRemaining] = useState(() => new Date(to).getTime() - Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setRemaining(new Date(to).getTime() - Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [to]);

  if (remaining <= 0) return <span className={cn('text-xs font-bold text-rose-200', className)}>Sale ended</span>;
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [
    ...(days ? [{ label: 'days', value: days }] : []),
    { label: 'hrs', value: hours },
    { label: 'min', value: minutes },
    { label: 'sec', value: seconds },
  ];
  return (
    <div className={cn('flex items-center gap-1.5', className)} aria-label="Sale countdown">
      {parts.map((part) => (
        <div key={part.label} className="rounded-lg bg-white/15 px-2 py-1 text-center backdrop-blur">
          <div className="text-sm font-extrabold leading-none text-white tabular-nums">{String(part.value).padStart(2, '0')}</div>
          <div className="text-[9px] font-semibold uppercase tracking-wide text-white/70">{part.label}</div>
        </div>
      ))}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'navy',
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  hint?: string;
  tone?: 'navy' | 'green' | 'amber' | 'rose';
}) {
  const tones = {
    navy: 'from-navy-600 to-navy-500',
    green: 'from-emerald-600 to-emerald-500',
    amber: 'from-amber-500 to-amber-400',
    rose: 'from-rose-600 to-rose-500',
  };
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        <div className={cn('rounded-xl bg-gradient-to-br p-2.5 text-white shadow-glow', tones[tone])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star} type="button" onClick={() => onChange(star)} aria-label={`${star} star`} className="p-0.5">
          <Star
            size={22}
            className={star <= value ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}
            fill={star <= value ? 'currentColor' : 'none'}
          />
        </button>
      ))}
    </div>
  );
}

export { StarHalf };
