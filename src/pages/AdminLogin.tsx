import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, Loader2, AlertCircle, Lock, User as UserIcon, ArrowLeft } from 'lucide-react';
import { api, ApiError } from '../lib/api';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Administrator login · JITENDRA STORE';
    sessionStorage.removeItem('js_admin_ok');
    api.get('/admin/me').then(() => navigate('/admin', { replace: true })).catch(() => undefined);
  }, [navigate]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNeedsSetup(false);
    setBusy(true);
    try {
      await api.post('/admin/login', { username: username.trim(), password });
      sessionStorage.setItem('js_admin_ok', '1');
      navigate('/admin', { replace: true });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Login failed. Please try again.';
      setError(message);
      setNeedsSetup(err instanceof ApiError && err.code === 'ADMIN_NOT_CONFIGURED');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-sheen px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm rounded-3xl bg-white/95 p-7 shadow-2xl backdrop-blur dark:bg-navy-900/90">
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-900 text-gold-300 dark:bg-white/10">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-navy-500 dark:text-navy-300">JITENDRA STORE</p>
            <h1 className="text-lg font-extrabold leading-tight text-navy-900 dark:text-white">Administrator login</h1>
          </div>
        </div>

        <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
          Restricted area. Credentials are verified on the server against environment variables — nothing is stored in the browser.
        </p>

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
        )}

        {needsSetup && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200">
            <p className="font-bold">One-time setup</p>
            <p className="mt-1 leading-relaxed">
              Add a variable named <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[10px] dark:bg-amber-400/20">ADMIN_PASSWORD</code> in
              Settings → Environment variables, then redeploy. Any password with <strong>at least 8 characters</strong> works —
              for example an 8-digit number. Username stays <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[10px] dark:bg-amber-400/20">jitendra</code> unless
              you also set <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[10px] dark:bg-amber-400/20">ADMIN_USERNAME</code>.
            </p>
          </div>
        )}

        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Username</span>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="field pl-9"
                autoComplete="username"
                placeholder="jitendra"
                required
              />
            </div>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Password</span>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                className="field pl-9"
                autoComplete="current-password"
                placeholder="••••••••"
                minLength={8}
                required
              />
            </div>
            <span className="mt-1 block text-[10px] text-slate-400 dark:text-slate-500">Minimum 8 characters — digits only is fine.</span>
          </label>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Sign in securely
          </button>
        </form>

        <Link to="/" className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-navy-700 dark:text-slate-400">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to store
        </Link>
      </motion.div>
    </div>
  );
}
