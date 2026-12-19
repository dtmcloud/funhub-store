export const SITE = {
  name: "Funhub",
  slogan: "One gift, two smiles",
  // Customer contact address (forwarded to the owner's inbox by Cloudflare Email Routing)
  email: "contact@funhub.com.au",
  dispatch: "1–2 business days",
  // Full links to social profiles (Instagram, TikTok, Facebook...). Google uses them to confirm the brand.
  socials: [] as string[],
  description:
    "Funhub is an Australian company bringing you the fun, viral toys everyone's talking about, picked for the people you love. One gift, two smiles.",
  // Live address. Can be overridden with NEXT_PUBLIC_SITE_URL, but doesn't need to be.
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.funhub.com.au").replace(/\/$/, ""),
};

/**
 * Test mode is ON by default: the site is hidden from Google and shows a "test mode" banner.
 * LAUNCH DAY: change the next line to `false` (or set NEXT_PUBLIC_TEST_MODE=0).
 */
const TEST_MODE_DEFAULT = true;
export const TEST_MODE =
  process.env.NEXT_PUBLIC_TEST_MODE === "0" ? false : process.env.NEXT_PUBLIC_TEST_MODE === "1" ? true : TEST_MODE_DEFAULT;

/** Absolute URL for structured data and share images. */
export const absUrl = (url: string) => (url.startsWith("http") ? url : `${SITE.url}${url}`);

/** Default share image (Facebook, WhatsApp, Messages) for pages without their own photo. */
export const OG_IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: `${SITE.name}: ${SITE.slogan}` };

/** Shortens text for meta descriptions at a word break (Google shows about 155 characters). */
export function clip(text: string, max = 155) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,.;:\s-]+$/, "")}…`;
}
