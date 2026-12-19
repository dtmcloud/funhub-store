import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <div className="panel center">
      <h1 className="h1">404</h1>
      <p className="h3">GAME OVER</p>
      <p className="muted">We couldn&apos;t find that page, but there are plenty of smiles in the shop.</p>
      <Link href="/shop" className="btn btn-primary">
        SHOP GIFTS
      </Link>
    </div>
  );
}
