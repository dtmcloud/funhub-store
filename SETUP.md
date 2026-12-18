# Funhub: going live in test mode

**Setup:** products, checkout and orders in **Shopify**; this static site on **Cloudflare Pages** (free); domain **www.funhub.com.au** from **Squarespace**.

Test mode means real website and real checkout, but **test payments only**, and the site is **hidden from Google** until launch day.

Time needed: about 45 minutes, plus waiting for the domain to switch over (usually under an hour, sometimes longer).

---

## 1. Shopify (about 15 min)

**1.1 Import the products**
- Shopify admin > **Products > Import** > upload `funhub-products-shopify.csv` > Import.
- Open each product and drag in its photo from the `photos` folder. Sweet Potato gets both `-1` and `-2`; put `-1` first.
- On each product, check **Price**, **Inventory** (set to 20 for now) and **Weight**. Shipping rates need a weight.
- The **first paragraph** of each description is the short tagline shown on product cards. The rest is the full description.
- The **Type** field (Food Squishies / Cute Critters / Multi-packs) sets the category on the site.
- The **tag `featured`** puts a product in "Best squeezers" on the home page.

**1.2 Connect the Headless channel**
- Shopify App Store > install **Headless** (free) > **Create storefront**.
- Open **Storefront API** and copy the **Public access token**. Never use the private one on the website.
- Products > select all > **More actions > Include in sales channels > Headless**. A product that's not on Headless won't show on the site.

**1.3 Turn on test payments**
- **Settings > Payments > Shopify Payments > Manage > Enable test mode**.
- To pay a test order, use card **4242 4242 4242 4242**, any future expiry date and any CVV. No real money moves.

**1.4 Remove the store password** (Shopify's password page blocks checkout for custom sites)
- **Online Store > Preferences > Password protection**: turn it off.
- Then **Online Store > Themes > … > Edit code > `layout/theme.liquid`**, and paste the contents of `shopify/theme-redirect.liquid` at the top of `<head>`. Anyone who lands on Shopify's own theme site is then sent to www.funhub.com.au.

**1.5 Shipping**
- **Settings > Shipping and delivery**: add a flat rate for Australia and a **free rate for orders over $100**. That's what the site promises.

**1.6 Don't connect www.funhub.com.au in Shopify's Domains settings.** That address belongs to the website.

---

## 2. GitHub (2 min)

Create an **empty private repository** called `funhub-store`. Don't add a README. Send Claude your GitHub username, and Claude pushes the code.

---

## 3. Cloudflare Pages (10 min)

1. Sign up free at **dash.cloudflare.com** > **Workers & Pages > Create > Pages > Connect to Git** > pick `funhub-store`.
2. Build settings:
   - Framework preset: **Next.js (Static HTML Export)**
   - Build command: `npx next build`
   - Build output directory: `out`
3. **Environment variables** (Production): copy them from `.env.example`, using your real Shopify address and public token, and keep `NEXT_PUBLIC_TEST_MODE=1`.
4. **Save and Deploy**. When it finishes, open `funhub-store.pages.dev` (or the address Cloudflare shows) and check the products are there.
5. **Custom domains > Set up a custom domain** > `www.funhub.com.au` > choose **My DNS provider**. Cloudflare shows the CNAME target, which is your `….pages.dev` address.

## 4. Squarespace DNS (5 min)

Squarespace > **Domains > funhub.com.au > DNS > DNS Settings**:
1. Under the Squarespace defaults, delete any existing **`www`** record. Don't touch **MX** or **TXT** records if you use email on this domain.
2. **Custom records > Add record**: Host `www`, Type **CNAME**, Data `funhub-store.pages.dev` (your exact `.pages.dev` address).
3. **Forwarding**: forward `@` (funhub.com.au) to `https://www.funhub.com.au`, as a permanent (301) redirect.
4. Wait until Cloudflare shows the custom domain as **Active**. It sets up HTTPS by itself.

## 5. Automatic rebuild when products change (5 min)

1. Cloudflare Pages > your project > **Settings > Builds > Deploy hooks** > Add (name `shopify`, branch `main`) > copy the URL.
2. Shopify > **Settings > Notifications > Webhooks > Create webhook**, three times with that same URL and format **JSON**:
   **Product creation**, **Product update** and **Product deletion**.
   Stock levels don't need a rebuild: product pages check stock live.

## 6. Place a test order

On your phone: www.funhub.com.au > add a squishy > **Checkout** > pay with 4242 4242 4242 4242. The order appears in Shopify > Orders, marked as a test order.

---

## Launch day checklist

- [ ] Real prices, stock, weights and descriptions in Shopify
- [ ] Shopify **Settings > Payments**: turn **off** test mode
- [ ] Cloudflare > Settings > Variables: set `NEXT_PUBLIC_TEST_MODE` to `0` > **Deployments > Retry deployment**
- [ ] Shipping, returns and contact details pages match your real policies
- [ ] Add the site to **Google Search Console** and submit `https://www.funhub.com.au/sitemap.xml`
