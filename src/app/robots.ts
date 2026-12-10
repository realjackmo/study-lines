import type { MetadataRoute } from "next";

const SITE = "https://briefedwork.com";

// Only the public pages are worth indexing; everything else needs a sign-in.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/login", "/terms", "/privacy"],
      disallow: ["/admin", "/courses", "/account", "/auth/", "/api/", "/forgot-password"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
