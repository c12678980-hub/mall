import { useCallback, useEffect, useState } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

export type Platform = 'ios' | 'android' | 'desktop' | 'other';

let deferredPrompt: InstallPromptEvent | null = null;
const watchers = new Set<() => void>();

function announce() {
  watchers.forEach((notify) => notify());
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const displayMode = window.matchMedia?.('(display-mode: standalone)').matches;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(displayMode || iosStandalone);
}

export function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  const iPadDesktopUa = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;
  if (/iPad|iPhone|iPod/.test(ua) || iPadDesktopUa) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Windows|Macintosh|Linux|CrOS/.test(ua)) return 'desktop';
  return 'other';
}

export function canInstallNow(): boolean {
  return Boolean(deferredPrompt);
}

// The browser fires this once, early, and only if the manifest, icons and service
// worker are all valid. Capture it before React mounts so the "Download app" button
// can replay the real install prompt later instead of being a dead button.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    announce();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    announce();
  });
}

export function useInstallApp() {
  const [ready, setReady] = useState<boolean>(canInstallNow);
  const [installed, setInstalled] = useState<boolean>(isStandalone);
  const [platform] = useState<Platform>(detectPlatform);

  useEffect(() => {
    const notify = () => {
      setReady(canInstallNow());
      setInstalled(isStandalone());
    };
    watchers.add(notify);
    window.addEventListener('appinstalled', notify);
    return () => {
      watchers.delete(notify);
      window.removeEventListener('appinstalled', notify);
    };
  }, []);

  const install = useCallback(async (): Promise<'installed' | 'dismissed' | 'unavailable'> => {
    const prompt = deferredPrompt;
    if (!prompt) return 'unavailable';
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') {
      deferredPrompt = null;
      setReady(false);
      setInstalled(true);
      announce();
      return 'installed';
    }
    return 'dismissed';
  }, []);

  return { ready, installed, platform, install };
}
