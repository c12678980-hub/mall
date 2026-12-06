import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, Loader2, AlertCircle, Lock, User as UserIcon, ArrowLeft, KeyRound } from 'lucide-react';
import { api, ApiError } from '../lib/api';

type Mode = 'login' | 'setup';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('jitendra');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Administrator login · JITENDRA STORE';
    sessionStorage.removeItem('js_admin_ok');
    api
      .get('/admin/me')
      .then(() => navigate('/admin', { replace: true }))
      .catch(() => undefined);
  }, [navigate]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (mode === 'setup' && password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'setup') {
        await api.post('/admin/setup', { username: username.trim(), password });
      } else {
        await api.post('/admin/login', { username: username.trim(), password });
      }
      sessionStorage.setItem('js_admin_ok', '1');
      navigate('/admin', { replace: true });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Request failed. Please try again.';
      setError(message);
      if (err instanceof ApiError && err.code === 'ADMIN_NOT_CONFIGURED') setMode('setup');
      if (err instanceof ApiError && err.code === 'ADMIN_ALREADY_CONFIGURED') setMode('login');
    } finally {
      setBusy(false);
    }
  };

  const isSetup = mode === 'setup';

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-sheen px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm rounded-3xl bg-white/95 p-7 shadow-2xl backdrop-blur dark:bg-navy-900/90"
      >
        <div className="flex items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-900 text-gold-300 dark:bg-white/10">
            {isSetup ? <KeyRound className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-navy-500 dark:text-navy-300">JITENDRA STORE</p>
            <h1 className="text-lg font-extrabold leading-tight text-navy-900 dark:text-white">
              {isSetup ? 'Create admin password' : 'Administrator login'}
            </h1>
          </div>
        </div>

        <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
          {isSetup
            ? 'No administrator password exists yet. Choose one now — it is stored on the server as a salted scrypt hash, never in the code or the browser.'
            : 'Restricted area. Credentials are verified on the server; nothing is stored in the browser.'}
        </p>

        {error && (
          <p
            role="alert"
            className="mt-3 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
          </p>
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
                name="adminUsername"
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
                name="adminPassword"
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                placeholder="••••••••"
                minLength={8}
                required
              />
            </div>
            <span className="mt-1 block text-[10px] text-slate-400 dark:text-slate-500">Minimum 8 characters — digits only is fine.</span>
          </label>

          {isSetup && (
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Confirm password</span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  type="password"
                  className="field pl-9"
                  name="adminConfirm"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  minLength={8}
                  required
                />
              </div>
            </label>
          )}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isSetup ? <KeyRound className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
            {isSetup ? 'Save password & open dashboard' : 'Sign in securely'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setError('');
            setMode(isSetup ? 'login' : 'setup');
          }}
          className="mt-3 w-full text-center text-[11px] font-bold text-navy-600 hover:underline dark:text-navy-200"
        >
          {isSetup ? 'I already have a password — sign in' : 'First time here? Create the admin password'}
        </button>

        <Link to="/" className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-navy-700 dark:text-slate-400">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to store
        </Link>
      </motion.div>
    </div>
  );
}
