import type { Metadata, Viewport } from "next";
import { Lexend } from "next/font/google";
import { ThemeScript, ThemeSync } from "@/components/theme-sync";
import { site } from "@/lib/site";
import "./globals.css";

const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin", "latin-ext"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: gym management in your browser`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f6f9" },
    { media: "(prefers-color-scheme: dark)", color: "#131920" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={lexend.variable} data-theme="dark" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
