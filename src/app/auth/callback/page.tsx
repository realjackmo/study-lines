import type { Metadata } from "next";
import { AuthShell } from "@/components/brand";
import { HashSession } from "./hash-session";

export const metadata: Metadata = { title: "Signing you in · Study Lines" };

/**
 * Landing point for links in Supabase's default emails (used until custom SMTP lets you edit the
 * templates). Those links put the session in the URL fragment, which only the browser can read.
 */
export default function CallbackPage() {
  return (
    <AuthShell>
      <HashSession />
    </AuthShell>
  );
}
