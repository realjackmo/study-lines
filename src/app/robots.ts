import type { MetadataRoute } from "next";

const SITE = "https://briefedwork.com";

// The landing page and the public pages are worth indexing; everything else needs a sign-in.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/$", "/landing/", "/login", "/terms", "/privacy"],
      disallow: ["/admin", "/dashboard", "/home", "/courses", "/account", "/auth/", "/api/", "/forgot-password"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
