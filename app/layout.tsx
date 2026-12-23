import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Little Help — Global Helping Platform",
    template: "%s | Little Help",
  },
  description:
    "Connect with people in need and people ready to help. Small help creates a big difference.",
  applicationName: "Little Help",
  openGraph: {
    title: "Little Help — Global Helping Platform",
    description:
      "Connect with people in need and people ready to help. Small help creates a big difference.",
    type: "website",
    siteName: "Little Help",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
