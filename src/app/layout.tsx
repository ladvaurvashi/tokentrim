import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const description =
  "Describe your LLM workload and get an instant, source-backed breakdown of cheaper models, caching, batch and routing savings.";

export const metadata: Metadata = {
  // Social platforms need absolute image URLs; set SITE_URL in production.
  metadataBase: new URL(siteUrl()),
  title: "TokenTrim: find out what your LLM bill should be",
  description,
  openGraph: {
    type: "website",
    siteName: "TokenTrim",
    title: "TokenTrim: find out what your LLM bill should be",
    description,
  },
  twitter: { card: "summary_large_image", title: "TokenTrim: find out what your LLM bill should be", description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
