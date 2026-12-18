"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";

// Thumb-reachable bottom tab bar, shown on phones only (see .tabbar in globals.css)
const TABS = [
  { href: "/", label: "HOME", icon: "M3 7 8 3l5 4v6H3z", match: (p: string) => p === "/" },
  { href: "/shop", label: "SHOP", icon: "M2 5h12l-1 8H3zM5 5V3h6v2", match: (p: string) => p.startsWith("/shop") || p.startsWith("/products") || p.startsWith("/category") },
  { href: "/account", label: "ACCOUNT", icon: "M5 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 14c0-3 3-5 6-5s6 2 6 5", match: (p: string) => p.startsWith("/account") },
  { href: "/cart", label: "CART", icon: "M1 2h3l2 8h7l2-6H5M6 13h1M12 13h1", match: (p: string) => p === "/cart" },
];

export default function MobileNav() {
  const path = usePathname() ?? "/";
  const { count, ready } = useCart();
  return (
    <nav className="tabbar" aria-label="Mobile">
      {TABS.map((t) => {
        const active = t.match(path);
        return (
          <Link key={t.href} href={t.href} className={active ? "tab active" : "tab"} aria-current={active ? "page" : undefined}>
            <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true" shapeRendering="crispEdges">
              <path d={t.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
            </svg>
            <span>{t.label}</span>
            {t.href === "/cart" && ready && count > 0 && <b className="tab-badge">{count}</b>}
          </Link>
        );
      })}
    </nav>
  );
}
