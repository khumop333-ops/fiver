import type { Metadata } from "next";
import "./globals.css";
import { APP_NAME, DEFAULT_VERTICAL } from "@/lib/config";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — Escrow-protected local gigs`,
    template: `%s · ${APP_NAME}`,
  },
  description: `${APP_NAME} connects vetted local workers with buyers. Payment is held in escrow and released only when the job is confirmed.`,
};

export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
