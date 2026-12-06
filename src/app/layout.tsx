import { DEFAULT_LOCALE, getCopy } from "@/config/copy";
import type { Metadata } from "next";
import "./globals.css";

const defaultCopy = getCopy(DEFAULT_LOCALE);
const englishCopy = getCopy("en");
const siteUrl = "https://tentcard.kevinspace.org.cn";
const siteName = `${defaultCopy.app.title} · ${englishCopy.app.title}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: defaultCopy.app.title,
  description: defaultCopy.app.description,
  applicationName: englishCopy.app.title,
  authors: [{ name: defaultCopy.about.authorName, url: defaultCopy.about.githubUrl }],
  keywords: [
    "TentCard Studio",
    defaultCopy.app.title,
    "tent card",
    "table tent",
    "name card",
    "vector PDF",
    "3D preview",
    "local-first",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName,
    title: siteName,
    description: defaultCopy.app.description,
    locale: "zh_CN",
    alternateLocale: ["en_US"],
    images: [{ url: "/illustrations/empty-card.png", width: 1024, height: 640, alt: siteName }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteName,
    description: defaultCopy.app.description,
    images: ["/illustrations/empty-card.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
