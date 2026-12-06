import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, ShieldCheck, User } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';

type LoginResponse = { admin: { username: string; role: string } };

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.post<LoginResponse>('/admin/login', { username, password });
      sessionStorage.setItem('js_admin_ok', JSON.stringify(res.admin));
      toast.success(`Signed in as ${res.admin.username}`);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in right now. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-navy-950 text-white">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-5 py-12 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="hidden lg:block">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">
            <ShieldCheck size={14} /> Administrator
          </span>
          <h1 className="mt-6 text-4xl font-black leading-tight">
            JITENDRA STORE
            <span className="mt-2 block bg-gradient-to-r from-gold-300 via-white to-navy-200 bg-clip-text text-transparent">
              Store control centre
            </span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-navy-200">
            Manage products, prices and stock, move orders through delivery, review registered customers and read
            support messages — all from one dashboard.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-navy-200">
            {['Catalogue, pricing and stock control', 'Order status and fulfilment', 'Customers, orders and support inbox'].map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-400/15 text-emerald-300">
                  <ShieldCheck size={13} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="w-full">
          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-7 shadow-2xl backdrop-blur-xl sm:p-9">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950">
                <KeyRound size={20} />
              </span>
              <div>
                <h2 className="text-lg font-extrabold">Administrator sign in</h2>
                <p className="text-xs text-navy-200">Authorised staff only</p>
              </div>
            </div>

            <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-navy-200">Username</span>
                <div className="relative">
                  <User size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-navy-950/60 py-3 pl-9 pr-3 text-sm text-white outline-none transition focus:border-gold-400 focus:ring-2 focus:ring-gold-400/30"
                    name="adminUsername"
                    autoComplete="username"
                    placeholder="jitendra"
                    required
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-navy-200">Password</span>
                <div className="relative">
                  <KeyRound size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-navy-950/60 py-3 pl-9 pr-3 text-sm text-white outline-none transition focus:border-gold-400 focus:ring-2 focus:ring-gold-400/30"
                    name="adminPassword"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200">
                  {error}
                </p>
              )}

              <button type="submit" disabled={busy} className="btn btn-gold w-full justify-center py-3 text-sm disabled:opacity-60">
                {busy ? 'Signing in…' : 'Open dashboard'}
              </button>
            </form>

            <Link to="/" className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-navy-200 transition hover:text-white">
              <ArrowLeft size={14} /> Back to store
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
