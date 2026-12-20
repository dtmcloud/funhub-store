"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

// The site keeps its own short list of pages visited in this tab, because the browser's
// "came from" information doesn't change when pages switch without a full reload.
const KEY = "funhub-trail-v1";
const readTrail = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};
const writeTrail = (t: string[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(t.slice(-30)));
  } catch {}
};

/** Mounted once (in the layout): records each page the customer visits in this tab. */
export function PageTrail() {
  const path = usePathname();
  useEffect(() => {
    const t = readTrail();
    if (t.at(-1) === path) return; // refresh
    if (t.at(-2) === path) t.pop(); // went back
    else t.push(path);
    writeTrail(t);
  }, [path]);
  return null;
}

/**
 * "Back" for every inner page: returns to the previous page on this site; if the customer
 * arrived from Google or a link (no previous page here), it opens the parent page instead.
 */
export function BackButton({ fallback }: { fallback: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="back-btn"
      onClick={() => {
        if (readTrail().length > 1) router.back();
        else router.push(fallback);
      }}
    >
      <span aria-hidden="true">&#9664;</span> BACK
    </button>
  );
}
