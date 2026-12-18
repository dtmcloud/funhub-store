export const SITE = {
  name: "Funhub",
  description: "Food-themed squishy toys — eggs, sweet potato, taro and more — for calmer days. Fast shipping across Australia.",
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
