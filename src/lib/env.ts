function need(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`);
  return value;
}

// The production Supabase project's public settings. Both are public by design: they ship to every
// browser, and row-level security protects the data. Environment variables override them (for a local
// or staging project). Vercel refuses NEXT_PUBLIC_ variables stored as "Secret", so these defaults
// also keep a deployment working when those variables are missing.
export const PROD_SUPABASE_URL = "https://bseksbbqaomodlbxzlek.supabase.co";
export const PUBLIC_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || PROD_SUPABASE_URL;
export const PUBLIC_SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_TsERM2KkKg-5Sntt9j9yHQ_wXCb3FYr";

// NEXT_PUBLIC_ values must be read with literal property access so Next.js can inline them.
export const env = {
  supabaseUrl: () => PUBLIC_SUPABASE_URL,
  supabasePublishableKey: () => PUBLIC_SUPABASE_KEY,
  supabaseSecretKey: () => need("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY),
  /**
   * Public address for links in invites and resets. On the dev site it is DEV_SITE_URL, else the
   * branch's own Vercel address, so its emails never point at production. On production it defaults
   * to the production domain.
   */
  siteUrl: () =>
    (
      (process.env.VERCEL_ENV === "preview" &&
        (process.env.DEV_SITE_URL || (process.env.VERCEL_BRANCH_URL && `https://${process.env.VERCEL_BRANCH_URL}`))) ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
      "http://localhost:3000"
    ).replace(/\/$/, ""),
};
