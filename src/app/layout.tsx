import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NormieRank — on-chain reputation for Normies",
  description:
    "Quantitative scorecards for every Normie. Rarity, pedigree, drift, AP yield. Built on api.normies.art.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <header className="sticky top-0 z-30 border-b border-[var(--color-edge)] bg-[var(--color-background)]/85 backdrop-blur">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-3 text-xs">
            <div className="flex items-center gap-6">
              <Link href="/" className="text-base font-bold tracking-tight text-[var(--color-accent)]">
                NORMIE<span className="text-[var(--color-foreground)]">RANK</span>
              </Link>
              <nav className="flex items-center gap-4 text-zinc-400">
                <Link href="/" className="hover:text-zinc-50">ranks</Link>
                <Link href="/market" className="hover:text-zinc-50">ap market</Link>
              </nav>
            </div>
            <div className="text-zinc-500">
              data: <a href="https://api.normies.art" className="hover:text-zinc-300" target="_blank">api.normies.art</a>
            </div>
          </div>
        </header>
        <main>{children}</main>
        <footer className="mt-16 border-t border-[var(--color-edge)] py-6 text-center text-xs text-zinc-500">
          built for the Normies hackathon · scoring is open methodology · all evidence linked
        </footer>
      </body>
    </html>
  );
}
