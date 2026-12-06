import { DEFAULT_LOCALE, getCopy } from "@/config/copy";
import type { Metadata } from 'next';
import './globals.css';
const { title, description } = getCopy(DEFAULT_LOCALE).app;
export const metadata: Metadata = { title, description };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
