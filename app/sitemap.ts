import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { GIFT_GUIDES, guideSubs } from "@/lib/gifts";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, categories } = await getCatalog();
  const { policies, articles } = await getContent();
  const now = new Date();
  // categories/home change whenever any product changes
  const newest = products.reduce<Date>((d, p) => (p.updatedAt && new Date(p.updatedAt) > d ? new Date(p.updatedAt) : d), new Date(0));
  const listed = newest.getTime() > 0 ? newest : now;
  return [
    { url: SITE.url, lastModified: listed, changeFrequency: "daily", priority: 1 },
    { url: `${SITE.url}/shop`, lastModified: listed, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE.url}/about`, lastModified: now, changeFrequency: "yearly", priority: 0.4 },
    ...GIFT_GUIDES.flatMap((g) => [
      { url: `${SITE.url}/gifts/${g.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 },
      ...guideSubs(g, products).map((s) => ({
        url: `${SITE.url}/gifts/${g.slug}/${s.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ]),
    { url: `${SITE.url}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE.url}/contact`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    ...policies.map((p) => ({
      url: `${SITE.url}/policies/${p.handle}`,
      lastModified: now,
      changeFrequency: "yearly" as const,
      priority: 0.2,
    })),
    ...(articles.length
      ? [
          { url: `${SITE.url}/blog`, lastModified: new Date(articles[0].publishedAt), changeFrequency: "weekly" as const, priority: 0.6 },
          ...articles.map((a) => ({
            url: `${SITE.url}/blog/${a.handle}`,
            lastModified: new Date(a.publishedAt),
            changeFrequency: "monthly" as const,
            priority: 0.6,
          })),
        ]
      : []),
    ...categories.map((c) => ({
      url: `${SITE.url}/category/${c.slug}`,
      lastModified: listed,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((p) => ({
      url: `${SITE.url}/products/${p.slug}`,
      lastModified: p.updatedAt ? new Date(p.updatedAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
