import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Night Out Pool",
  description: "Split nights out with friends — powered by Bunq + AI",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f8f7ff]">
        <div className="mx-auto max-w-md min-h-dvh flex flex-col">{children}</div>
      </body>
    </html>
  );
}
