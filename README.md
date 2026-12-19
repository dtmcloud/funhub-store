# Funhub: One gift, two smiles

Online shop for Funhub, an Australian company selling fun, viral and trending toys.
Live at **https://www.funhub.com.au** (Cloudflare), with products, cart, checkout and
customer accounts from **Shopify** (Headless channel).

**Setup, launch day and Shopify settings: see [SETUP.md](SETUP.md).**

## How it's built

- **Next.js 15, static export.** Every page is plain HTML made at build time: very fast, cheap
  to host, and fully readable by Google. Cloudflare rebuilds on every push to `main`.
- **Products** are loaded from Shopify when the site is built. Stock, cart, discount codes,
  sign-in, orders, addresses and store credit are live from Shopify in the browser.
- **Checkout** is Shopify's secure checkout, opened in a new tab; the shop tab follows the
  payment status (`/payment`).
- **No server and no secrets.** The site only uses Shopify's public (browser-safe) keys.

## Folders

| Path | What's there |
| --- | --- |
| `app/` | Pages (home, shop, category, product, cart, account, payment, about) and SEO files (sitemap, robots, manifest) |
| `components/` | Header/footer, product cards, cart, account, payment page |
| `lib/` | Shopify connections (`shopify.ts`, `shopifyCart.ts`, `customerAccount.ts`), catalogue, site settings (`site.ts`) |
| `public/` | Logo, icons, share image (`og.jpg`), sample product photos, Cloudflare headers (`_headers`) |

## Run locally

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # writes the static site to ./out
```

## SEO and speed checklist

- One `<h1>` per page, unique titles and descriptions, canonical URLs, `en-AU`
- Structured data: Organization (slogan, AU), WebSite, Product (price, stock), CollectionPage, Breadcrumbs, AboutPage
- Share image for every page (product photo or `og.jpg`)
- Sitemap with real "last updated" dates; robots.txt hides cart/account/payment
- **Test mode hides the whole site from Google** until launch (`lib/site.ts`)
- Photos in WebP at two sizes; only the main photo loads first; the rest load as you scroll
- One self-hosted variable font file, preloaded, with a size-matched fallback (no text jump)
- Long browser caching for code and fonts (`public/_headers`)
