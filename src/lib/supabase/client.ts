import { createBrowserClient } from "@supabase/ssr";
import { PUBLIC_SUPABASE_KEY, PUBLIC_SUPABASE_URL } from "@/lib/env";

/** Browser client. Stores the session in cookies, so the server sees it on the next request. */
export function createClient() {
  return createBrowserClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_KEY);
}
