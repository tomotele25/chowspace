"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Zap, Bell, Smartphone } from "lucide-react";
import { useInstallPrompt } from "@/lib/useInstallPrompt";
import {
  canShowInstallBanner,
  recordBannerSeen,
  dismissInstallBanner,
} from "@/lib/installBannerVisibility";

const IOS_APP_URL =
  process.env.NEXT_PUBLIC_IOS_APP_URL ||
  "https://apps.apple.com/ng/app/chowspace/id6800899251";

const SHOW_DELAY_MS = 4000;

// Never interrupt an order in progress, and staff/vendor dashboards aren't
// the audience for a customer app.
const EXCLUDED_PREFIXES = [
  "/checkout",
  "/Payment-Redirect",
  "/admin",
  "/manager",
  "/riders",
  "/vendors",
];

const isExcluded = (pathname) =>
  EXCLUDED_PREFIXES.some((p) => pathname.startsWith(p));

const BENEFITS = [
  { icon: Zap, text: "Reorder your favourites in a tap" },
  { icon: Bell, text: "Live updates on every order" },
  { icon: Smartphone, text: "Right on your home screen" },
];

/**
 * "Get the app" bottom sheet, mounted once in pages/_app.js.
 *
 * iOS → App Store listing. Android → the browser's native PWA install prompt,
 * shown only once `beforeinstallprompt` has fired (so the button always
 * works). Desktop gets nothing.
 *
 * It's position: fixed, so it overlays the page rather than pushing content
 * around — no layout shift no matter when it opens.
 *
 * Install/prompt mechanics live in lib/useInstallPrompt.js; visibility rules
 * (7-day dismiss cooldown + impression cap) in lib/installBannerVisibility.js.
 */
export default function GetAppSheet() {
  const router = useRouter();
  const { platform, canInstall, promptInstall } = useInstallPrompt();
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Once closed by the user, don't re-open for the rest of this visit.
  const [done, setDone] = useState(false);
  const primaryRef = useRef(null);

  const pathname = router.pathname || "";
  const excluded = isExcluded(pathname);

  const eligible =
    (platform === "ios" &&
      Boolean(IOS_APP_URL) &&
      typeof window !== "undefined" &&
      window.navigator.standalone !== true) ||
    (platform === "android" && canInstall);

  // Open after a short delay. Depends on pathname, so heading into checkout
  // before it fires cancels it.
  useEffect(() => {
    if (show || done || !eligible || excluded) return;
    const t = setTimeout(() => {
      if (!canShowInstallBanner()) return;
      setShow(true);
      recordBannerSeen();
    }, SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, [eligible, excluded, show, done]);

  // Navigated somewhere it shouldn't be — close quietly, not a dismissal.
  useEffect(() => {
    if (show && excluded) setShow(false);
  }, [show, excluded]);

  const close = (dismissed) => {
    if (dismissed) dismissInstallBanner();
    setDone(true);
    setLeaving(true);
    setTimeout(() => {
      setShow(false);
      setLeaving(false);
    }, 300);
  };

  // While open: lock body scroll, focus the primary button, Escape closes.
  useEffect(() => {
    if (!show) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    primaryRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") close(true);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  if (!show) return null;

  const isIOS = platform === "ios";

  const handlePrimary = async () => {
    if (isIOS) {
      window.open(IOS_APP_URL, "_blank", "noopener,noreferrer");
      close(false);
      return;
    }
    const accepted = await promptInstall();
    close(!accepted);
  };

  return (
    <>
      <style>{`
        @keyframes cs-sheet-rise { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes cs-sheet-sink { from { transform: translateY(0); } to { transform: translateY(100%); } }
        @keyframes cs-fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes cs-fade-out { from { opacity: 1; } to { opacity: 0; } }
        .cs-sheet { animation: cs-sheet-rise 0.4s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .cs-sheet.leaving { animation: cs-sheet-sink 0.3s ease-in forwards; }
        .cs-backdrop { animation: cs-fade-in 0.3s ease-out forwards; }
        .cs-backdrop.leaving { animation: cs-fade-out 0.3s ease-in forwards; }
      `}</style>

      <div
        className={`cs-backdrop ${leaving ? "leaving" : ""} fixed inset-0 z-[998] bg-black/45`}
        onClick={() => close(true)}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="get-app-sheet-title"
        className={`cs-sheet ${leaving ? "leaving" : ""} fixed inset-x-0 bottom-0 z-[999] mx-auto w-full max-w-md rounded-t-3xl bg-white shadow-2xl`}
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" }}
      >
        <div className="flex justify-center pt-3">
          <span className="h-1.5 w-10 rounded-full bg-gray-300" />
        </div>

        <div className="px-6 pt-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl font-extrabold text-white"
              style={{
                background: "linear-gradient(135deg, #AE2108 0%, #c73a1e 100%)",
                boxShadow: "0 6px 16px rgba(174,33,8,0.35)",
              }}
            >
              C
            </div>
            <div className="min-w-0">
              <h2
                id="get-app-sheet-title"
                className="text-lg font-bold leading-tight text-gray-900"
              >
                Get the Chowspace app
              </h2>
              <p className="mt-0.5 text-sm text-gray-500">
                {isIOS ? "Free on the App Store" : "Installs in seconds, no store needed"}
              </p>
            </div>
          </div>

          <ul className="mt-5 space-y-3">
            {BENEFITS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-gray-700">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#AE2108]/10">
                  <Icon className="h-4 w-4 text-[#AE2108]" />
                </span>
                {text}
              </li>
            ))}
          </ul>

          <button
            ref={primaryRef}
            onClick={handlePrimary}
            className="mt-6 w-full rounded-xl py-3.5 text-sm font-bold text-white"
            style={{
              background: "linear-gradient(135deg, #AE2108 0%, #c73a1e 100%)",
              boxShadow: "0 6px 18px rgba(174,33,8,0.3)",
            }}
          >
            {isIOS ? "Download on the App Store" : "Install app"}
          </button>

          <button
            onClick={() => close(true)}
            className="mt-2 w-full py-2.5 text-sm font-medium text-gray-500"
          >
            Not now
          </button>
        </div>
      </div>
    </>
  );
}
