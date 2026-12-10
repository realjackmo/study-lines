"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function HashSession() {
  const [error, setError] = useState("");

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    // Drop the tokens from the address bar and history.
    window.history.replaceState(null, "", window.location.pathname);
    (async () => {
      const access_token = hash.get("access_token");
      const refresh_token = hash.get("refresh_token");
      if (!access_token || !refresh_token) {
        setError(hash.get("error_description")?.replace(/\+/g, " ") || "This link is missing its sign-in details.");
        return;
      }
      const { error } = await createClient().auth.setSession({ access_token, refresh_token });
      if (error) setError("This link has expired or was already used.");
      else {
        const type = hash.get("type");
        window.location.replace(type === "invite" || type === "recovery" ? "/auth/set-password" : "/home");
      }
    })();
  }, []);

  if (!error) {
    return (
      <>
        <h1>Signing you in…</h1>
        <p className="mute" style={{ marginTop: 8 }}>
          One moment.
        </p>
      </>
    );
  }
  return (
    <>
      <h1>That link didn’t work</h1>
      <p className="warn" role="alert" style={{ marginTop: 16 }}>
        {error}
      </p>
      <p>
        Ask your admin for a new invitation, or <Link href="/forgot-password">reset your password</Link>.
      </p>
      <p>
        <Link className="btn c" href="/login">
          Go to sign in
        </Link>
      </p>
    </>
  );
}
