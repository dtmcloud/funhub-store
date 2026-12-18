import type { MetadataRoute } from "next";
import { SITE, TEST_MODE } from "@/lib/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (TEST_MODE) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/cart", "/account", "/payment"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
