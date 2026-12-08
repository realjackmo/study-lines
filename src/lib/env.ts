function need(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`);
  return value;
}

// NEXT_PUBLIC_ values must be read with literal property access so Next.js can inline them.
export const env = {
  supabaseUrl: () => need("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: () =>
    need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  supabaseSecretKey: () => need("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY),
  /** Public address for links in invites and resets. On Vercel it defaults to the production domain. */
  siteUrl: () =>
    (
      process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
      "http://localhost:3000"
    ).replace(/\/$/, ""),
};
