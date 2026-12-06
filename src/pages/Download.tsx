import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Download, Monitor, Share, ShieldCheck, Smartphone, Sparkles, WifiOff, Zap } from 'lucide-react';
import { InstallAppButton } from '../components/InstallApp';
import { useInstallApp } from '../lib/install';

const BENEFITS = [
  {
    icon: Zap,
    title: 'Opens in one tap',
    body: 'A JITENDRA STORE icon sits on your home screen or desktop, so you skip the browser and start shopping instantly.',
  },
  {
    icon: WifiOff,
    title: 'Built for slow networks',
    body: 'The app shell is cached on your device, so the store opens quickly even when your connection is weak.',
  },
  {
    icon: ShieldCheck,
    title: 'No app store needed',
    body: 'It installs straight from the browser — no Play Store or App Store download, no extra permissions, no waiting.',
  },
  {
    icon: Sparkles,
    title: 'Always up to date',
    body: 'Every time you open the app it loads the latest prices, offers and products. You never reinstall to update.',
  },
];

const DEVICES = [
  {
    icon: Smartphone,
    title: 'Android',
    body: 'Open this store in Chrome, tap the ⋮ menu, then choose “Install app” or “Add to Home screen”.',
  },
  {
    icon: Share,
    title: 'iPhone & iPad',
    body: 'Open this store in Safari, tap Share, then choose “Add to Home Screen” and tap Add.',
  },
  {
    icon: Monitor,
    title: 'Windows, macOS & Linux',
    body: 'Open this store in Chrome, Edge or Brave, then click the install icon in the address bar.',
  },
];

export default function DownloadApp() {
  const { installed, ready } = useInstallApp();

  const status = installed
    ? 'The app is installed on this device.'
    : ready
      ? 'This browser can install the app right now.'
      : 'Pick your device below for the two-step install.';

  return (
    <div className="container-page py-10">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 p-8 text-white shadow-premium dark:border-white/10 sm:p-12">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300 ring-1 ring-white/20">
          <Download className="h-3.5 w-3.5" /> Install the app
        </span>
        <h1 className="mt-5 max-w-2xl text-3xl font-extrabold leading-tight sm:text-4xl">
          Download the JITENDRA STORE app
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
          Add JITENDRA STORE to your phone, tablet or computer. It installs from your browser in seconds — the same
          account, cart, wishlist and orders, in a faster full-screen app.
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
          <InstallAppButton
            label="Install the app"
            className="btn-primary h-12 justify-center gap-2 px-7 text-sm shadow-lg shadow-navy-950/40"
          />
          <Link
            to="/products"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/25 px-6 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Continue shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <p className="mt-4 flex items-center gap-2 text-xs text-slate-300">
          <CheckCircle2 className="h-4 w-4 text-emerald-300" /> {status}
        </p>
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-extrabold text-navy-950 dark:text-white">Install on your device</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          JITENDRA STORE is a Progressive Web App, so there is nothing to download from an app store.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {DEVICES.map((device) => (
            <div
              key={device.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-white/10 dark:bg-navy-950"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-700 dark:bg-white/5 dark:text-navy-200">
                <device.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-navy-950 dark:text-white">{device.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{device.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-extrabold text-navy-950 dark:text-white">Why install it</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {BENEFITS.map((benefit) => (
            <div
              key={benefit.title}
              className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-white/10 dark:bg-navy-950"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-navy-700 to-navy-500 text-white">
                <benefit.icon className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-navy-950 dark:text-white">{benefit.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{benefit.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-8 rounded-2xl bg-navy-50 p-5 text-xs leading-relaxed text-navy-800 dark:bg-white/5 dark:text-slate-300">
        Tip: after installing, open the app once while you are online so prices and offers are ready to load. You can
        remove the app at any time from your home screen or browser settings — your account and orders stay safe.
      </p>
    </div>
  );
}
