export const SITE = {
  name: "Funhub",
  description: "Food-themed squishy toys — eggs, sweet potato, taro and more — for calmer days. Fast shipping across Australia.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
};

/**
 * Test mode (NEXT_PUBLIC_TEST_MODE=1): the whole site is hidden from search engines
 * (noindex + robots.txt blocks everything) and shows a "test mode" banner.
 * Turn it off on launch day by deleting the variable (or setting it to 0) and redeploying.
 */
export const TEST_MODE = process.env.NEXT_PUBLIC_TEST_MODE === "1";
