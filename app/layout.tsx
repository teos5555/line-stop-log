import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Line Stop Log",
  description: "Log assembly line stops and see where the time went",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <header>
          <strong>Line Stop Log</strong>
          <nav>
            <Link href="/">Stops</Link>
            <Link href="/summary">Summary</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
