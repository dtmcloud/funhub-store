import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, categories } = await getCatalog();
  const now = new Date();
  // categories/home change whenever any product changes
  const newest = products.reduce<Date>((d, p) => (p.updatedAt && new Date(p.updatedAt) > d ? new Date(p.updatedAt) : d), new Date(0));
  const listed = newest.getTime() > 0 ? newest : now;
  return [
    { url: SITE.url, lastModified: listed, changeFrequency: "daily", priority: 1 },
    { url: `${SITE.url}/shop`, lastModified: listed, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE.url}/about`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE.url}/credit`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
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
