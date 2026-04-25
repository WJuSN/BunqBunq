import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Providers } from "@/components/providers";
import { PhoneEmulator } from "@/components/phone-emulator";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist-sans",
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
  themeColor: "#060608",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={geist.variable}>
      <body style={{ background: "#060608", margin: 0, padding: 0 }}>
        <PhoneEmulator>
          <Providers>{children}</Providers>
        </PhoneEmulator>
      </body>
    </html>
  );
}
