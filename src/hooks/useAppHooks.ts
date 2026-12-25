import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return { isInstallable: Boolean(deferredPrompt), isInstalled, install };
}

export function useResolvedMediaUrl(mediaKey: string | undefined, resolver: (key: string | undefined) => Promise<string | null>) {
  const [url, setUrl] = useState<string | null>(
    mediaKey && (mediaKey.startsWith('/') || mediaKey.startsWith('http') || mediaKey.startsWith('data:') || mediaKey.startsWith('blob:'))
      ? mediaKey
      : null
  );

  useEffect(() => {
    let active = true;
    if (!mediaKey) {
      setUrl(null);
      return;
    }
    if (mediaKey.startsWith('/') || mediaKey.startsWith('http') || mediaKey.startsWith('data:') || mediaKey.startsWith('blob:')) {
      setUrl(mediaKey);
      return;
    }
    resolver(mediaKey).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [mediaKey, resolver]);

  return url;
}
