# Funhub — squishy toy store (Next.js 15)

A pixel-style storefront for squishy toys, built with the App Router. Every catalogue page is pre-rendered to static HTML at build time, so it is fast and fully crawlable.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production
```

Set your live domain so canonical URLs, sitemap and structured data are correct:

```bash
NEXT_PUBLIC_SITE_URL=https://yourshop.com npm run build
```

**Going live with Shopify + your domain: see [SETUP.md](SETUP.md).**

## Open it on your phone

**Same Wi-Fi (quickest):**

```bash
npm run dev -- -H 0.0.0.0
```

Find your computer's local IP (macOS: `ipconfig getifaddr en0`, Windows: `ipconfig`) and open `http://<that-ip>:3000` on your phone.

**Public link (Vercel, free):** push the folder to GitHub, import it at vercel.com/new, then set `NEXT_PUBLIC_SITE_URL` to your domain. Each push redeploys.

On the phone, choose Share > Add to Home Screen to open it full-screen like an app.

## Mobile features

- Bottom tab bar (Home / Shop / Squishy / Cart with item count) within thumb reach
- Sticky Add-to-cart bar above the tab bar on product pages
- Swipeable category chips, 2-column product grid, stacked cart rows
- Tap targets of 44px or more, no tap delay, no sticky hover effects on touch screens
- Safe-area padding for notched iPhones, web app manifest and home-screen icons

## Pages

| Route | What it is | Rendering |
| --- | --- | --- |
| `/` | Hero, featured products, categories | Static |
| `/shop` | All products + category chips | Static |
| `/category/[slug]` | One category | SSG (`generateStaticParams`) |
| `/products/[slug]` | Product detail, add to cart, related items | SSG |
| `/cart` | Cart (localStorage), totals, free-shipping threshold | Static shell + client |
| `/about`, 404 | Info page and "Game Over" page | Static |
| `/sitemap.xml`, `/robots.txt` | Generated from the catalogue | Static |

## SEO and performance

- Per-page `title`, `description`, canonical and Open Graph via `generateMetadata`
- JSON-LD: `Organization`, `Product` (price, stock, rating) and `BreadcrumbList`
- `/cart` is `noindex` and disallowed in robots.txt
- Product photos are pre-sized WebP files (640px for cards, 1254px for product pages) served with `srcset`, fixed width/height (no layout shift) and lazy loading below the fold
- Fonts (Chakra Petch for headings + Lexend for body text) are self-hosted through `@fontsource`, with no third-party font calls
- Only the cart widgets are client components; everything else is a server component (about 110 kB first load JS)

## Customising

- **Products and categories**: `lib/products.ts`. Replace the array with a fetch from Shopify, Sanity, Supabase or another source and keep the helper functions.
- **Product photos**: put square photos in `public/products/` as `<slug>-640.webp` and `<slug>-1254.webp`, then list them in the product's `images` in `lib/products.ts`. The first image is the main one.
- **Theme**: CSS variables at the top of `app/globals.css`. `--px` controls the thickness of the pixel borders.
- **Brand name / domain**: `lib/site.ts`.
- **Checkout**: the CHECKOUT button in `components/CartBits.tsx` is a placeholder. Connect Stripe Checkout or the Shopify Storefront API there.
