import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
});

// VERCEL_URL points at the individual deployment, which can sit behind
// deployment protection. Prefer the stable production domain so social
// cards resolve for anyone, not just a logged-in Vercel user.
const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: "Preflight: know your exit before you enter",
  description:
    "Paste a Solana token mint, size your position, and see what it actually costs to get out. One verdict, one max safe exit size, every input auditable.",
  applicationName: "Preflight",
  keywords: ["Solana", "exit liquidity", "position sizing", "CoinGecko", "Jupiter", "DeFi risk"],
  openGraph: {
    title: "Preflight: know your exit before you enter",
    description:
      "Exit-risk preflight for Solana long-tail tokens. One verdict and one max safe exit size, computed from live pool depth and volume.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Preflight: know your exit before you enter",
    description:
      "Exit-risk preflight for Solana long-tail tokens. One verdict and one max safe exit size, computed from live pool depth and volume.",
  },
};

export const viewport: Viewport = {
  themeColor: "#07090c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <div className="relative z-10 flex min-h-dvh flex-col">{children}</div>
      </body>
    </html>
  );
}
