import type { MetadataRoute } from "next";
import { isLive } from "@/lib/site";

const SITE = "https://briefedwork.com";

// The landing page and the public pages are worth indexing; everything else needs a sign-in.
export default function robots(): MetadataRoute.Robots {
  // The dev site and other previews stay out of search engines.
  if (!isLive) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: ["/$", "/landing/", "/login", "/terms", "/privacy"],
      disallow: ["/admin", "/dashboard", "/home", "/courses", "/account", "/auth/", "/api/", "/forgot-password"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
