import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Smartphone, Loader2, ShieldCheck, ArrowRight, KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';

type Mode = 'mobile' | 'email';

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'USA (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+65', label: 'Singapore (+65)' },
];

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.3-1.7 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.3 14.7 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.4 0-.6-.06-1.1-.15-1.6H12z" />
    </svg>
  );
}

export default function Login() {
  const { user, config, integrations, googleSignIn, firebasePhoneSend, firebasePhoneVerify, serverOtpSend, serverOtpVerify, login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/';

  const [mode, setMode] = useState<Mode>('mobile');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [notice, setNotice] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const useFirebasePhone = integrations.firebase && Boolean(config?.firebase.configured);

  useEffect(() => {
    if (user) navigate(next, { replace: true });
  }, [user, navigate, next]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  const e164 = `${countryCode}${phone.replace(/\D/g, '')}`;

  const validatePhone = () => {
    const digits = phone.replace(/\D/g, '');
    if (countryCode === '+91' && !/^[6-9]\d{9}$/.test(digits)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return false;
    }
    if (digits.length < 8) {
      setError('Enter a valid mobile number.');
      return false;
    }
    return true;
  };

  const google = async () => {
    setError('');
    setBusy('google');
    try {
      await googleSignIn();
      toast('Signed in with Google.', 'success');
    } catch (err) {
      const message = (err as Error).message || 'Google sign-in failed.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy('');
    }
  };

  const sendOtp = async () => {
    setError('');
    setPreviewCode('');
    if (!validatePhone()) return;
    setBusy('send');
    try {
      if (useFirebasePhone) {
        await firebasePhoneSend(e164, 'recaptcha-container');
        setNotice('Firebase has sent an SMS OTP to your number. Enter the 6-digit code below.');
      } else {
        const res = await serverOtpSend(phone.replace(/\D/g, ''), countryCode);
        setNotice(res.notice);
        if (res.previewCode) setPreviewCode(res.previewCode);
      }
      setOtpSent(true);
      setCooldown(30);
      toast('OTP sent.', 'success');
    } catch (err) {
      const message = err instanceof ApiError || err instanceof Error ? err.message : 'Could not send the OTP.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy('');
    }
  };

  const verifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setBusy('verify');
    try {
      if (useFirebasePhone) {
        await firebasePhoneVerify(e164, otp);
      } else {
        await serverOtpVerify(phone.replace(/\D/g, ''), countryCode, otp);
      }
      toast('Mobile number verified. Welcome back!', 'success');
      navigate(next, { replace: true });
    } catch (err) {
      const message = (err as Error).message || 'Invalid OTP. Please try again.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy('');
    }
  };

  const emailLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy('email');
    try {
      await login(email.trim(), password);
      toast('Signed in successfully.', 'success');
      navigate(next, { replace: true });
    } catch (err) {
      const message = (err as Error).message || 'Invalid email or password.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="container-page py-10">
      <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
        <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="hidden flex-col justify-center rounded-3xl bg-navy-sheen p-8 text-white md:flex">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-navy-200">JITENDRA STORE</p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight">Your trusted online shopping destination.</h1>
          <p className="mt-3 text-sm text-navy-100">
            Sign in to track orders, save addresses and sync your wishlist across devices.
          </p>
          <ul className="mt-6 space-y-2 text-xs text-navy-100">
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" /> Real Firebase Google &amp; phone authentication</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" /> Secure HTTP-only session cookies</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5" /> Order history and live tracking</li>
          </ul>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="surface p-6">
          <h2 className="text-xl font-extrabold text-navy-900 dark:text-white">Sign in</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Use Google, your mobile number or email.</p>

          <button
            type="button"
            onClick={google}
            disabled={busy === 'google' || !config}
            className="btn mt-5 w-full border border-slate-200 bg-white text-navy-900 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10"
          >
            {busy === 'google' ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleGlyph />} Continue with Google
          </button>
          {!integrations.firebase && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Google and Firebase phone sign-in appear once Firebase web keys are configured. Mobile OTP and email still work.
            </p>
          )}

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">or</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5">
            <button
              type="button"
              onClick={() => { setMode('mobile'); setError(''); }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${mode === 'mobile' ? 'bg-white text-navy-800 shadow-sm dark:bg-navy-800 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile OTP
            </button>
            <button
              type="button"
              onClick={() => { setMode('email'); setError(''); }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${mode === 'email' ? 'bg-white text-navy-800 shadow-sm dark:bg-navy-800 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}
            >
              <Mail className="h-3.5 w-3.5" /> Email
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          )}

          {mode === 'mobile' ? (
            <div className="mt-4 space-y-3">
              {!otpSent ? (
                <>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Country code</span>
                    <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className="field">
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Mobile number</span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-2 text-sm font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">{countryCode}</span>
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        inputMode="numeric"
                        placeholder="98765 43210"
                        autoComplete="tel-national"
                        className="field flex-1"
                      />
                    </div>
                  </label>
                  <button type="button" onClick={sendOtp} disabled={busy === 'send'} className="btn-primary w-full">
                    {busy === 'send' ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Send OTP
                  </button>
                </>
              ) : (
                <form onSubmit={verifyOtp} className="space-y-3">
                  <p className="rounded-lg bg-navy-50 px-3 py-2 text-[11px] font-semibold text-navy-800 dark:bg-white/5 dark:text-navy-200">{notice}</p>
                  {previewCode && (
                    <p className="rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-300">
                      Demo mode — SMS provider not configured. Your OTP is {previewCode}
                    </p>
                  )}
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Enter 6-digit OTP</span>
                    <input
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="••••••"
                      className="field text-center text-lg font-extrabold tracking-[0.5em]"
                      autoFocus
                    />
                  </label>
                  <button type="submit" disabled={busy === 'verify'} className="btn-primary w-full">
                    {busy === 'verify' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} Verify &amp; sign in
                  </button>
                  <div className="flex items-center justify-between text-[11px]">
                    <button type="button" onClick={() => { setOtpSent(false); setOtp(''); setError(''); }} className="font-bold text-slate-500 hover:text-navy-700 dark:text-slate-400">
                      Change number
                    </button>
                    <button type="button" onClick={sendOtp} disabled={cooldown > 0 || busy === 'send'} className="font-bold text-navy-700 disabled:text-slate-400 dark:text-navy-300">
                      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              )}
              <div id="recaptcha-container" />
            </div>
          ) : (
            <form onSubmit={emailLogin} className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Email</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="field" placeholder="you@example.com" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Password</span>
                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" className="field" placeholder="••••••••" />
              </label>
              <button type="submit" disabled={busy === 'email'} className="btn-primary w-full">
                {busy === 'email' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />} Sign in
              </button>
            </form>
          )}

          <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
            New to JITENDRA STORE?{' '}
            <Link to="/register" className="font-extrabold text-navy-700 hover:underline dark:text-navy-300">Create an account</Link>
          </p>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            Store administrator? <Link to="/admin/login" className="font-bold hover:underline">Admin login</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
