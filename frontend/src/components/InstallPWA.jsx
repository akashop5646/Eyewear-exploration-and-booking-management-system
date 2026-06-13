import { useEffect, useMemo, useState } from "react";

const DISMISS_KEY = "pwa_install_banner_dismissed";

function isStandaloneMode() {
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true
  );
}

function isIOSSafari() {
  const ua = window.navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(ua);
  const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|opr\//.test(ua);
  return isIos && isSafari;
}

function InstallPWA() {
  const isAdminRoute = window.location.pathname.startsWith("/admin");
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "true";
    } catch {
      return false;
    }
  });

  const [showIosInstructions] = useState(() => {
    if (typeof window === "undefined") return false;
    return isIOSSafari() && !isStandaloneMode();
  });

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const shouldShow = useMemo(() => {
    if (!isAdminRoute) return false;
    if (dismissed) return false;
    return Boolean(deferredPrompt) || showIosInstructions;
  }, [deferredPrompt, dismissed, isAdminRoute, showIosInstructions]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "true");
    } catch {
      // Ignore storage failures and just hide for this session.
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  if (!isAdminRoute) return null;
  if (!shouldShow) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[80] md:left-auto md:right-6 md:max-w-md">
      <div className="rounded-2xl border border-[#d6e8e8] bg-white/95 p-4 shadow-[0_12px_40px_rgba(15,31,31,0.16)] backdrop-blur">
        <div className="mb-2 flex items-start justify-between gap-3">
          <p className="text-sm font-semibold text-[#0f5f5f]">Install App</p>
          <button
            type="button"
            onClick={handleDismiss}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#d6e8e8] text-[#0f5f5f] hover:bg-[#f3fbfa]"
            aria-label="Dismiss install banner"
          >
            <span className="material-symbols-outlined !text-[16px]">close</span>
          </button>
        </div>

        {deferredPrompt ? (
          <>
            <p className="text-sm leading-relaxed text-[#2f4f4f]">
              Install this app for a faster full-screen dashboard experience.
            </p>
            <button
              type="button"
              onClick={handleInstallClick}
              className="mt-3 w-full rounded-xl bg-[#1f7a7a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#176565]"
            >
              Install App
            </button>
          </>
        ) : (
          <p className="text-sm leading-relaxed text-[#2f4f4f]">
            Install this app: Tap the Share icon below and select Add to Home Screen.
          </p>
        )}
      </div>
    </div>
  );
}

export default InstallPWA;
