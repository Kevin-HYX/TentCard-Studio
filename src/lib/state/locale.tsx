"use client";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, getCopy, getLocale, isLocale, setLocale, subscribeLocale, type Locale } from "@/config/copy";

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, () => DEFAULT_LOCALE);
}

export function toggleLocale() {
  const next = getLocale() === "zh" ? "en" : "zh";
  localStorage.setItem(LOCALE_STORAGE_KEY, next);
  setLocale(next);
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  useEffect(() => {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(saved)) setLocale(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
    document.title = getCopy(locale).app.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", getCopy(locale).app.description);
  }, [locale]);
  return children;
}
