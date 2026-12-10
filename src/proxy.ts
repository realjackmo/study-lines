import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { PUBLIC_SUPABASE_KEY, PUBLIC_SUPABASE_URL } from "@/lib/env";

// Paths reachable without a session.
const PUBLIC_EXACT = ["/"];
const PUBLIC = ["/login", "/forgot-password", "/auth/", "/api/health", "/terms", "/privacy", "/robots.txt", "/sitemap.xml"];

/**
 * Refreshes the Supabase session cookie on every request and sends signed-out visitors to /login.
 * This is an optimistic check only; pages and Server Functions verify the user again (lib/auth.ts).
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims validates the JWT; do not put code between createServerClient and this call.
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;
  const path = request.nextUrl.pathname;

  // Signed in already: skip the form. A "reason" means /home sent them back because the account
  // couldn't be opened, so show the form with that message instead of looping.
  if (signedIn && path === "/login" && !request.nextUrl.searchParams.has("reason")) {
    const to = request.nextUrl.clone();
    to.pathname = "/home";
    to.search = "";
    return withCookies(NextResponse.redirect(to), response);
  }
  if (!signedIn && !PUBLIC_EXACT.includes(path) && !PUBLIC.some((p) => path.startsWith(p))) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return withCookies(NextResponse.redirect(to), response);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};

/** Keep any refreshed session cookies when answering with a redirect. */
function withCookies(to: NextResponse, from: NextResponse) {
  for (const c of from.cookies.getAll()) to.cookies.set(c);
  return to;
}
