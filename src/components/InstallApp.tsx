import { useState } from 'react';
import { CheckCircle2, Download, Monitor, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { useInstallApp, type Platform } from '../lib/install';
import { useToast } from '../context/ToastContext';

const STEPS: Record<Platform, { icon: typeof Share; title: string; steps: string[] }> = {
  ios: {
    icon: Share,
    title: 'iPhone / iPad (Safari)',
    steps: [
      'Open this store in Safari.',
      'Tap the Share button in the toolbar.',
      'Choose “Add to Home Screen”, then tap Add.',
    ],
  },
  android: {
    icon: Smartphone,
    title: 'Android (Chrome)',
    steps: [
      'Open this store in Chrome.',
      'Tap the ⋮ menu in the top-right corner.',
      'Choose “Install app” or “Add to Home screen”.',
    ],
  },
  desktop: {
    icon: Monitor,
    title: 'Windows / macOS / Linux',
    steps: [
      'Open this store in Chrome, Edge or Brave.',
      'Click the install icon in the address bar, or open the browser menu.',
      'Choose “Install JITENDRA STORE”.',
    ],
  },
  other: {
    icon: MoreVertical,
    title: 'Your device',
    steps: [
      'Open this store in Chrome, Edge or Safari.',
      'Open the browser menu and choose “Install app” or “Add to Home screen”.',
    ],
  },
};

function InstallInstructions({ platform, onClose }: { platform: Platform; onClose: () => void }) {
  const info = STEPS[platform];
  const Icon = info.icon;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-navy-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to install the JITENDRA STORE app"
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl dark:bg-navy-950 sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-navy-700 to-navy-500 text-white">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-navy-600 dark:text-navy-300">
                Install the app
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold text-navy-950 dark:text-white">{info.title}</h2>
            </div>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost h-9 w-9 p-0" aria-label="Close install instructions">
            <X className="h-4 w-4" />
          </button>
        </div>

        <ol className="mt-5 space-y-3">
          {info.steps.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy-700 text-[11px] font-bold text-white">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <p className="mt-5 rounded-xl bg-navy-50 p-3 text-xs leading-relaxed text-navy-800 dark:bg-white/5 dark:text-slate-300">
          JITENDRA STORE installs straight from your browser — no Play Store or App Store download, and the app updates
          itself automatically.
        </p>

        <button type="button" onClick={onClose} className="btn-primary mt-5 h-11 w-full justify-center text-sm">
          Got it
        </button>
      </div>
    </div>
  );
}

export function InstallAppButton({
  className = '',
  label = 'Download app',
  iconOnly = false,
}: {
  className?: string;
  label?: string;
  iconOnly?: boolean;
}) {
  const toast = useToast();
  const { ready, installed, platform, install } = useInstallApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    if (installed) {
      toast.success('The JITENDRA STORE app is already installed on this device.');
      return;
    }
    if (!ready) {
      setOpen(true);
      return;
    }
    setBusy(true);
    try {
      const outcome = await install();
      if (outcome === 'installed') toast.success('JITENDRA STORE was added to your device.');
      else if (outcome === 'unavailable') setOpen(true);
    } catch {
      setOpen(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        aria-label={installed ? 'App installed' : label}
        className={className || 'btn-ghost h-10 gap-1.5 rounded-full px-3 text-xs'}
      >
        {installed ? <CheckCircle2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
        {!iconOnly && <span>{installed ? 'App installed' : label}</span>}
      </button>
      {open && <InstallInstructions platform={platform} onClose={() => setOpen(false)} />}
    </>
  );
}
