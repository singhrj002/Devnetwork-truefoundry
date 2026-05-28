import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { GatewayStatus } from "../components/GatewayStatus";

export const metadata: Metadata = {
  title: "Lumen — Opportunity Infrastructure for Youth",
  description:
    "Young people are not unskilled — their skills are hidden. Lumen makes them visible and routes each person to local economic opportunity.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="border-b border-white/10 sticky top-0 z-30 backdrop-blur bg-ink/70">
          <div className="mx-auto max-w-7xl px-6 h-14 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
                <span className="inline-block size-2 rounded-full bg-accent dot-pulse" />
                Lumen
              </Link>
              <GatewayStatus />
            </div>
            <nav className="flex items-center gap-3 text-sm text-white/70">
              <Link href="/youth/login" className="hover:text-white">Youth</Link>
              <Link href="/employer/post" className="hover:text-white">Employer</Link>
              <Link href="/ngo" className="hover:text-white">NGO</Link>
              <Link href="/intelligence" className="hover:text-white">Government</Link>
              <Link href="/admin" className="hover:text-white">Admin</Link>
              <Link href="/youth/dashboard" className="ml-2 btn-primary !py-1.5 !px-3 !text-xs">My dashboard →</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-10">{children}</main>
        <footer className="mx-auto max-w-7xl px-6 py-10 text-xs text-white/40">
          Young people are not unskilled — their skills are hidden. Lumen makes them visible.
        </footer>
      </body>
    </html>
  );
}
