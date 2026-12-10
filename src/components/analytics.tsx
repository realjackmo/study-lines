"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

// Google Analytics 4, kept privacy-safe:
// - only on the production domain, so local and preview builds send nothing
// - page views are sent by hand with the path alone: no query strings or hashes
//   (they can hold search terms, emails or sign-in tokens)
// - ids in paths (people, courses, lessons) are replaced with ":id"
// - no user ids, no Google signals, no ad personalisation
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-T0KSWQB1C2";
const PROD_HOST = "briefedwork.com";

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

const ID_SEGMENT = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+)$/i;

export function cleanPath(path: string): string {
  const bare = path.split(/[?#]/)[0] || "/";
  return bare
    .split("/")
    .map((part) => (ID_SEGMENT.test(part) ? ":id" : part))
    .join("/");
}

function cleanReferrer(ref: string): string | undefined {
  if (!ref) return undefined;
  try {
    const url = new URL(ref);
    return url.origin + cleanPath(url.pathname);
  } catch {
    return undefined;
  }
}

function setup(): Gtag | undefined {
  if (typeof window === "undefined" || window.location.hostname !== PROD_HOST) return undefined;
  if (window.gtag) return window.gtag;
  window.dataLayer = window.dataLayer || [];
  const gtag: Gtag = function () {
    // gtag.js expects the arguments object itself
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", GA_ID, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
  return gtag;
}

export function Analytics() {
  const pathname = usePathname();
  const previous = useRef<string | undefined>(undefined);

  useEffect(() => {
    const gtag = setup();
    if (!gtag || !pathname) return;
    const location = window.location.origin + cleanPath(pathname);
    if (location === previous.current) return;
    const referrer = previous.current ?? cleanReferrer(document.referrer);
    previous.current = location;
    // set() makes later events on this page (scrolls, outbound clicks) carry the clean address too
    gtag("set", { page_location: location, page_referrer: referrer });
    gtag("event", "page_view", { page_location: location, page_referrer: referrer, page_title: document.title });
  }, [pathname]);

  return null;
}
