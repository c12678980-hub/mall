import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, UserPlus, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Register() {
  const { user, register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate('/', { replace: true });
  }, [user, navigate]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (name.trim().length < 3) {
      setError('Enter your full name (at least 3 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password);
      toast('Account created. Welcome to JITENDRA STORE!', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      const message = (err as Error).message || 'Could not create your account.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : /[A-Z]/.test(password) && /\d/.test(password) ? 3 : 2;

  return (
    <div className="container-page py-10">
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
        <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="hidden flex-col justify-center rounded-3xl bg-navy-sheen p-8 text-white md:flex">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-navy-200">JOIN JITENDRA STORE</p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight">Shopping made premium, simple and secure.</h1>
          <ul className="mt-6 space-y-2 text-xs text-navy-100">
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" /> Save addresses for one-tap checkout</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" /> Track every order in real time</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" /> Wishlist and comparison tools</li>
          </ul>
        </motion.div>

        <motion.form initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} onSubmit={submit} className="surface p-6">
          <h2 className="text-xl font-extrabold text-navy-900 dark:text-white">Create your account</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">It takes less than a minute.</p>

          {error && (
            <p role="alert" className="mt-3 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          )}

          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Full name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className="field" placeholder="Jitendra Kumar" autoComplete="name" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Email</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="field" placeholder="you@example.com" autoComplete="email" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Password</span>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" className="field" placeholder="Minimum 8 characters" autoComplete="new-password" />
            </label>
            {password.length > 0 && (
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((level) => (
                  <span
                    key={level}
                    className={`h-1 flex-1 rounded-full ${strength >= level ? (strength === 3 ? 'bg-emerald-500' : strength === 2 ? 'bg-amber-400' : 'bg-rose-400') : 'bg-slate-200 dark:bg-white/10'}`}
                  />
                ))}
                <span className="ml-1 text-[10px] font-bold uppercase text-slate-400">
                  {strength === 3 ? 'Strong' : strength === 2 ? 'Medium' : 'Weak'}
                </span>
              </div>
            )}
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Confirm password</span>
              <input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" className="field" placeholder="Re-enter password" autoComplete="new-password" />
            </label>
          </div>

          <button type="submit" disabled={busy} className="btn-primary mt-4 w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Create account
          </button>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5" /> Passwords are hashed with scrypt on the server
          </p>

          <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-extrabold text-navy-700 hover:underline dark:text-navy-300">Sign in</Link>
          </p>
        </motion.form>
      </div>
    </div>
  );
}
