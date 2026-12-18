"use client";

import { useEffect } from "react";

/** Full-screen "taking you to payment" screen, shown until Shopify's payment page opens. */
export function RedirectOverlay({ show, onRestore }: { show: boolean; onRestore: () => void }) {
  // if the customer comes back with the Back button, the page may be restored as it was: hide it
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && onRestore();
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [onRestore]);
  useEffect(() => {
    if (!show) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [show]);
  if (!show) return null;
  return (
    <div className="redirect-overlay" role="alertdialog" aria-modal="true" aria-live="assertive" aria-label="Opening secure payment">
      <div className="panel redirect-box">
        <div className="pixel-loader" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="h3">TAKING YOU TO SECURE PAYMENT</p>
        <p>Please don&apos;t refresh or press back.</p>
        <p className="muted small">Payment is handled securely by Shopify. This only takes a moment.</p>
      </div>
    </div>
  );
}
