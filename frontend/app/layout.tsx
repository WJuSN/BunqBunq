import type { Metadata } from "next";
import { Caveat, Inter } from "next/font/google";
import "./globals.css";

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Night Out Pool",
  description: "Split nights out with friends — powered by Bunq + AI",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#f6f2e8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${caveat.variable} ${inter.variable} h-full`}>
      <body className="min-h-full" style={{ background: "var(--paper)", color: "var(--ink)" }}>
        <div className="mx-auto max-w-md min-h-dvh flex flex-col relative overflow-x-hidden">
          {children}
        </div>
      </body>
    </html>
  );
}
