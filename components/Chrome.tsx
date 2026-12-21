import Image from "next/image";
import Link from "next/link";
import { BackButton } from "./BackButton";
import { CartCount } from "./CartBits";
import { getCatalog } from "@/lib/catalog";
import { getContent, POLICY_LABEL } from "@/lib/content";
import { SITE, TEST_MODE } from "@/lib/site";

const ANNOUNCEMENTS = [
  "ONE GIFT, TWO SMILES",
  "FREE SHIPPING OVER $100",
  `DISPATCHED IN ${SITE.dispatch.toUpperCase()}`,
  "AUSTRALIAN BASED",
];

export async function Header() {
  const { products, source, note } = await getCatalog();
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
          {/* fixed menu: stays tidy however many toy types the shop has */}
          <li>
            <Link href="/shop">SHOP</Link>
          </li>
          <li className="hide-sm">
            {/* full page load so the shop reads ?sort=new */}
            <a href="/shop?sort=new">NEW IN</a>
          </li>
          <li className="hide-sm hide-md">
            <Link href="/gifts/birthday">BIRTHDAY</Link>
          </li>
          <li className="hide-sm hide-md">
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
  const { policies, articles } = await getContent();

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
          <p className="small">
            <a href={`mailto:${SITE.email}`} className="text-link">
              {SITE.email}
            </a>
          </p>
        </div>
        <div>
          <p className="h4">SHOP</p>
          <ul>
            <li>
              <Link href="/shop">All toys</Link>
            </li>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/category/${c.slug}`}>{c.name}</Link>
              </li>
            ))}
            <li>
              <Link href="/gifts/birthday">Birthday gifts</Link>
            </li>
            {articles.length > 0 && (
              <li>
                <Link href="/blog">Gift guides</Link>
              </li>
            )}
          </ul>
        </div>
        <div>
          <p className="h4">HELP</p>
          <ul>
            <li>
              <Link href="/about">About us</Link>
            </li>
            <li>
              <Link href="/faq">FAQ</Link>
            </li>
            <li>
              <Link href="/contact">Contact us</Link>
            </li>
            <li>
              <Link href="/account">My orders</Link>
            </li>
            {policies.map((p) => (
              <li key={p.handle}>
                <Link href={`/policies/${p.handle}`}>{POLICY_LABEL[p.handle] ?? p.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="container muted small copyright">
        &copy; {new Date().getFullYear()} {SITE.name}. {SITE.slogan}.
      </p>
    </footer>
  );
}

/** Back button + "Home > Shop > ..." trail, shown at the top of every inner page. */
export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  // Back goes to the previous page; if there isn't one on this site, to the parent in the trail
  const parent = [...items].reverse().find((it) => it.href)?.href ?? "/";
  return (
    <div className="crumbs-row">
      <BackButton fallback={parent} />
      <nav aria-label="Breadcrumb" className="crumbs">
        <ol>
          {items.map((it, i) => (
            <li key={i}>{it.href ? <Link href={it.href}>{it.name}</Link> : <span aria-current="page">{it.name}</span>}</li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
