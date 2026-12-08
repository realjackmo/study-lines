import { createBrowserClient } from "@supabase/ssr";

/** Browser client. Stores the session in cookies, so the server sees it on the next request. */
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
}
