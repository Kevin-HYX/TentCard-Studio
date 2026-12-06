"use client";
import { useLocale } from "@/lib/state/locale";
import { COPY } from "@/config/copy";
import {
  createContext,
  useCallback,
  useMemo,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { FontReadError, readLocalFonts, type FontReadIssue, type LocalFont } from "@/lib/font/fonts";
import { fontLabel, rememberFont, uniqueFonts } from "@/lib/font/font-options";

type FontLibrary = {
  families: string[];
  recent: string[];
  loaded: boolean;
  loading: boolean;
  error: string;
  load: () => Promise<LocalFont[]>;
  remember: (family: string) => void;
};
const Context = createContext<FontLibrary | null>(null);
export function FontLibraryProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const [families, setFamilies] = useState<string[]>([]),
    [recent, setRecent] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false),
    [loading, setLoading] = useState(false),
    [issue, setIssue] = useState<FontReadIssue | null>(null);
  const sortedFamilies = useMemo(() => [...families].sort((a, b) =>
    fontLabel(a, locale).localeCompare(fontLabel(b, locale), locale)), [families, locale]);
  const pending = useRef<Promise<LocalFont[]> | null>(null);
  const load = useCallback(() => {
    if (pending.current) return pending.current;
    setLoading(true);
    setIssue(null);
    pending.current = readLocalFonts()
      .then((fonts) => {
        setFamilies(uniqueFonts(fonts.map(font => font.family)));
        setLoaded(true);
        return fonts;
      })
      .catch((e) => {
        setIssue(e instanceof FontReadError ? e.issue : "readFailed");
        throw e;
      })
      .finally(() => {
        pending.current = null;
        setLoading(false);
      });
    return pending.current;
  }, []);
  return (
    <Context.Provider
      value={{
        families: sortedFamilies,
        recent,
        loaded,
        loading,
        error: issue ? COPY.font[issue] : "",
        load,
        remember: (family) => setRecent((list) => rememberFont(list, family)),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useFontLibrary() {
  const value = useContext(Context);
  if (!value) throw new Error(COPY.font.providerRequired);
  return value;
}
