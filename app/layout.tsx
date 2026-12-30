import type { Metadata } from "next";
import {
  Courier_Prime,
  Instrument_Serif,
  Inter,
  JetBrains_Mono,
} from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

const courierPrime = Courier_Prime({
  variable: "--font-courier-prime",
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "https://scriptoria-weld.vercel.app");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Scriptoria — From imagination to cinema",
    template: "%s | Scriptoria",
  },
  description:
    "Private-first, AI-powered screenplay writing, Story Bible, collaboration, and story publishing studio.",
  keywords: [
    "screenwriting",
    "screenplay editor",
    "script writing",
    "story bible",
    "film scripts",
    "publish stories",
    "Scriptoria",
  ],
  authors: [{ name: "Scriptoria" }],
  creator: "Scriptoria",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Scriptoria",
    title: "Scriptoria — From imagination to cinema",
    description:
      "Private-first screenplay writing studio with Story Bible, collaboration, and a community reader feed.",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Scriptoria — From imagination to cinema",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Scriptoria — From imagination to cinema",
    description:
      "Private-first screenplay writing studio with Story Bible, collaboration, and a community reader feed.",
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${instrumentSerif.variable} ${courierPrime.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink-primary">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
