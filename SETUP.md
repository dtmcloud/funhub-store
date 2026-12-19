# Funhub: going live in test mode

**Setup:** products, checkout and orders in **Shopify**; this static site on **Cloudflare Workers** (static files, free); domain **www.funhub.com.au** from **Squarespace**.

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

## 3. Cloudflare (Workers project, connected to GitHub)

Cloudflare now creates **Workers** projects instead of Pages. The repo includes `wrangler.jsonc`, which makes the Worker serve the site as plain static files (no server code).

1. **Workers & Pages > funhub-store > Settings > Build**:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - **Build variables and secrets**: add the variables from `.env.example` here. They must be *build* variables, because the site reads them while it's being built. Keep `NEXT_PUBLIC_TEST_MODE=1`.
2. Push to GitHub (or **Deployments > Retry**). When it's done, open `funhub-store.<your-name>.workers.dev` and check the store loads.

## 4. Domain: move DNS to Cloudflare (one-off, about 15 min plus waiting)

A Worker can only use your own domain if Cloudflare manages the domain's DNS. You **keep the domain registered with Squarespace**; only the nameservers change. Bonus: `funhub.com.au` (without www) works too.

1. Cloudflare dashboard > **Add a domain** > `funhub.com.au` > **Free** plan. Cloudflare copies your existing DNS records. Check that any **MX** (email) and **TXT** records are in the list.
2. Cloudflare shows **two nameservers**, like `xxx.ns.cloudflare.com`.
3. Squarespace > **Domains > funhub.com.au > DNS > Domain nameservers > Use custom nameservers**: enter the two Cloudflare nameservers and save.
4. Wait for Cloudflare to email that the domain is **Active**. Usually this takes under an hour, but it can take up to 24 hours.
5. **Workers & Pages > funhub-store > Settings > Domains & Routes > Add > Custom domain**: add `www.funhub.com.au`, then also add `funhub.com.au`.
6. Optional: to send `funhub.com.au` to `www`, go to **Rules > Redirect Rules** and use the "Redirect from root to www" template.

## 5. Automatic rebuild when products change (5 min)

1. Cloudflare > **Workers & Pages > funhub-store > Settings > Build > Deploy hooks** > Add (name `shopify`, branch `main`) > copy the URL.
2. Shopify > **Settings > Notifications > Webhooks > Create webhook**, three times with that same URL and format **JSON**:
   **Product creation**, **Product update** and **Product deletion**.
   Stock levels don't need a rebuild: product pages check stock live.

## 6. Place a test order

On your phone: www.funhub.com.au > add a squishy > **Checkout** > pay with 4242 4242 4242 4242. The order appears in Shopify > Orders, marked as a test order.

---

## Launch day checklist

- [ ] Real prices, stock, weights and descriptions in Shopify
- [ ] Shopify **Settings > Payments**: turn **off** test mode
- [ ] Cloudflare > funhub-store > Settings > Build > Build variables: set `NEXT_PUBLIC_TEST_MODE` to `0` > **Deployments > Retry**
- [ ] Shipping, returns and contact details pages match your real policies
- [ ] Add the site to **Google Search Console** and submit `https://www.funhub.com.au/sitemap.xml`

## Selling store credit (top-ups with bonus)

The website only shows the packs and puts them in the cart. Shopify takes the payment,
and Shopify Flow adds the credit. The website never touches anyone's balance.

### 1. Create the credit product (Shopify admin > Products > Add product)
- Title: `Store credit top-up`
- Tag: `credit-pack`
- Untick "This is a physical product" (no shipping)
- Sales channels: tick **Headless**
- Add one variant per pack (option name `Pack`):

| Variant (Pack) | Price | SKU          | Compare-at (optional) |
|----------------|-------|--------------|-----------------------|
| Normal         | 50    | CREDIT-50    |                       |
| Promo          | 50    | CREDIT-100   |                       |

- **SKU = how many dollars of credit the customer gets.** `CREDIT-100` = $100 credit.
- Change price or SKU any time; the /credit page updates instantly (no rebuild).
- A SKU that doesn't match `CREDIT-<number>` is hidden from the page (safety against typos).
- Inventory: don't track quantity.
- Exclude this product from discount codes (in each discount, apply it to a collection that
  doesn't include the credit product).

### 2. Stop store credit being used to buy credit (free, Shopify Flow)
On Basic, Shopify doesn't allow hiding store credit for certain products (that needs a paid
app or Shopify Plus). Instead, the Flow below refuses those orders: no credit is added, the
order is cancelled and refunded automatically, and you get an email. The /credit page tells
customers this up front.

### 3. Shopify Flow (Apps > Shopify Flow > Create workflow)
1. Trigger: **Order paid**
2. Condition A: at least one `order.lineItems` item has **SKU starts with** `CREDIT-`
   (in Flow: "At least one of order / lineItems", then "sku starts with CREDIT-").
   If not: stop (normal orders are ignored).
3. Condition B (on the "Then" side of A):
   `Order / Payment gateway names` **includes** `shopify_store_credit`
   - **Then** (paid with store credit = not allowed):
     - Action **Cancel order**: tick *Refund items*, tick *Send a notification to the
       customer*, reason *Other*. The store credit goes back to their balance.
     - Action **Send internal email** to you:
       "Order {{ order.name }} tried to buy credit with store credit - cancelled and refunded."
   - **Otherwise** (paid by card etc.) - only if `Order / Customer` exists:
4. Action: **For each** `order.lineItems`
5. Inside it, condition: `lineItemsForeachitem.sku` **starts with** `CREDIT-`
   Then action: **Send Admin API request**, mutation **storeCreditAccountCredit**, inputs:

```
{
  "id": "{{ order.customer.id }}",
  "creditInput": {
    "creditAmount": {
      "amount": "{{ lineItemsForeachitem.sku | remove: 'CREDIT-' | times: lineItemsForeachitem.quantity }}",
      "currencyCode": "AUD"
    },
    "expiresAt": "{{ 'now' | date: '%s' | plus: 94608000 | date: '%Y-%m-%d' }}"
  }
}
```
(94608000 seconds = 3 years. Australian gift card rules: purchased credit must last at least 3 years.)

6. Turn the workflow on. Test with a test-mode order while signed in (pay by card).

Every credit shows in the customer's profile (Customers > customer > Store credit) with its
source, and Flow keeps a run log (Apps > Shopify Flow > Activity).
If a top-up order is refunded, remove the credit in the customer's profile.
