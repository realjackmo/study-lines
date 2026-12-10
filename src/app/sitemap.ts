import type { MetadataRoute } from "next";

const SITE = "https://briefedwork.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/login`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
