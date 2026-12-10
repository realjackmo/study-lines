import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";
import { Analytics } from "@/components/analytics";
import { EnvBadge } from "@/components/env-badge";
import { isLive } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL("https://briefedwork.com"),
  ...(isLive ? {} : { robots: { index: false, follow: false } }),
  title: "Briefed",
  description: "Short time. Long game. Short courses you finish in 30 minutes, with enough to lead the conversation, not just follow it.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        <Suspense fallback={null}>
          <Analytics />
        </Suspense>
        <EnvBadge />
      </body>
    </html>
  );
}
