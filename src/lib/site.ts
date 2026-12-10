import { PUBLIC_SUPABASE_URL, PROD_SUPABASE_URL } from "@/lib/env";

/**
 * Which copy of Briefed this is. Vercel sets VERCEL_ENV: "production" for briefedwork.com (the main
 * branch), "preview" for the dev site (the dev branch) and other branches. Locally it is unset.
 */
export const deployEnv = (process.env.VERCEL_ENV ?? "local") as "production" | "preview" | "development" | "local";
export const isLive = deployEnv === "production";

/** True when this copy reads and writes the live database. */
export const usesLiveData = PUBLIC_SUPABASE_URL === PROD_SUPABASE_URL;
