import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { siteUrl } from "@/lib/site";

/*
 * Root layout is intentionally bare: the website's styles and chrome live
 * in app/(site)/layout.tsx so the embedded Sanity Studio at /cms loads
 * without them. Two self-hosted typefaces (next/font): Cormorant Garamond
 * for display headings, Manrope for everything else.
 * Speed (TTR-6048): neither is preloaded. The preloads (about 100 KB) were fetched at high priority next to the
 * page's largest paint on a phone connection; text shows at once in next/font's size-matched fallback and swaps in.
 */
const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"], display: "swap", variable: "--font-display", preload: false });
const text = Manrope({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--font-text", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Capital Investment LLC", template: "%s - Capital Investment LLC" },
  applicationName: "Capital Investment LLC",
  formatDetection: { telephone: false, address: false, email: false },
  icons: { icon: [{ url: "/images/brand/logo-mark.webp", type: "image/webp" }], apple: "/images/brand/logo-mark.webp" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#121821" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-US" className={`${display.variable} ${text.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
