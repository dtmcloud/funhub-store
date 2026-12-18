import Image from "next/image";
import Link from "next/link";
import { CartCount } from "./CartBits";
import { getCatalog } from "@/lib/catalog";
import { SITE, TEST_MODE } from "@/lib/site";

const ANNOUNCEMENTS = [
  "FREE SHIPPING OVER $100",
  "SHIPS FROM SYDNEY IN 1 BUSINESS DAY",
  "30-DAY RETURNS",
  "SQUEEZE POINTS ON EVERY ORDER",
];

export async function Header() {
  const { categories, products, source, note } = await getCatalog();
  return (
    <header className="header">
      {TEST_MODE && (
        <div className="test-banner" role="status">
          TEST MODE: test payments only &middot;{" "}
          {source === "shopify"
            ? `Shopify connected (${products.length} products)`
            : `${note ?? "Shopify not connected"}: showing sample products`}
        </div>
      )}
      <div className="announce" role="region" aria-label="Store announcements">
        <div className="marquee">
          {/* two identical copies make a seamless loop; the second is hidden from screen readers */}
          {[0, 1].map((copy) => (
            <ul key={copy} className="marquee-group" aria-hidden={copy === 1 ? true : undefined}>
              {ANNOUNCEMENTS.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <nav className="nav container" aria-label="Main">
        <Link href="/" className="logo" aria-label={`${SITE.name} home`}>
          <span className="logo-chip">
            <Image src="/logo.svg" alt="" width={80} height={48} priority />
          </span>
          {/* brand name kept for search engines and screen readers, hidden visually */}
          <span className="sr-only">{SITE.name}</span>
        </Link>
        <ul className="nav-links">
          <li>
            <Link href="/shop">SHOP</Link>
          </li>
          {categories.map((c) => (
            <li key={c.slug} className="hide-sm hide-md">
              <Link href={`/category/${c.slug}`}>{c.name.toUpperCase()}</Link>
            </li>
          ))}
          <li className="hide-sm">
            <Link href="/about">ABOUT</Link>
          </li>
        </ul>
        <div className="nav-right">
          <Link href="/account" className="account-link">
            ACCOUNT
          </Link>
          <CartCount />
        </div>
      </nav>
    </header>
  );
}

export async function Footer() {
  const { categories } = await getCatalog();
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <p className="logo">
            <span className="logo-chip">
              <Image src="/logo.svg" alt="" width={80} height={48} />
            </span>
            <span className="sr-only">{SITE.name}</span>
          </p>
          <p className="muted">{SITE.description}</p>
        </div>
        <div>
          <p className="h4">SHOP</p>
          <ul>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/category/${c.slug}`}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="h4">INFO</p>
          <ul>
            <li>
              <Link href="/about">About us</Link>
            </li>
            <li>
              <Link href="/account">My orders</Link>
            </li>
            <li>
              <Link href="/credit">Store credit</Link>
            </li>
            <li>
              <Link href="/cart">Cart</Link>
            </li>
          </ul>
        </div>
      </div>
      <p className="container muted small copyright">
        &copy; {new Date().getFullYear()} {SITE.name}. KEEP CALM AND SQUEEZE ON.
      </p>
    </footer>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <ol>
        {items.map((it, i) => (
          <li key={i}>{it.href ? <Link href={it.href}>{it.name}</Link> : <span aria-current="page">{it.name}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
