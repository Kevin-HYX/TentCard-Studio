import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { fontIdentity } from "./font-options";
export interface LocalFont {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
  blob(): Promise<Blob>;
}
declare global {
  interface Window {
    queryLocalFonts?: () => Promise<LocalFont[]>;
  }
}
let available: LocalFont[] | null = null;
export const commonFonts = [
  "Microsoft YaHei",
  "SimSun",
  "SimHei",
  "KaiTi",
  "FangSong",
  "Arial",
  "Times New Roman",
  "Segoe UI",
  "PingFang SC",
  "Heiti SC",
  "Noto Sans CJK SC",
];
export type FontReadIssue = "unsupportedBrowser" | "permissionPending" | "permissionDenied" | "emptyLibrary" | "readFailed";
export class FontReadError extends UserError {
  constructor(readonly issue: FontReadIssue, options?: ErrorOptions) {
    super(COPY.font[issue], options);
  }
}
const normalized = fontIdentity;
export async function readLocalFonts() {
  if (available) return available;
  if (!window.isSecureContext || !window.queryLocalFonts)
    throw new FontReadError("unsupportedBrowser");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const fonts = await Promise.race([
      window.queryLocalFonts(),
      new Promise<LocalFont[]>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new FontReadError("permissionPending"),
            ),
          15000,
        );
      }),
    ]);
    if (!fonts.length) {
      const permission = await navigator.permissions.query({ name: "local-fonts" as PermissionName });
      if (permission.state === "denied") throw new FontReadError("permissionDenied");
      if (permission.state === "prompt") throw new FontReadError("permissionPending");
      throw new FontReadError("emptyLibrary");
    }
    available = fonts;
    return fonts;
  } catch (error) {
    if (error instanceof UserError) throw error;
    const denied = error instanceof Error && error.name === "NotAllowedError";
    throw new FontReadError(denied ? "permissionDenied" : "readFailed", { cause: error });
  } finally {
    clearTimeout(timer);
  }
}
export function selectFont(fonts: LocalFont[], family: string, bold: boolean) {
  const candidates = fonts.filter(
    (f) =>
      normalized(f.family) === normalized(family) ||
      normalized(f.fullName) === normalized(family),
  );
  if (!candidates.length)
    throw new UserError(
      COPY.font.missingFamily(family),
    );
  const upright = candidates.filter((f) => !/italic|oblique|斜/i.test(f.style));
  const pool = upright.length ? upright : candidates;
  const exact = pool.find((f) =>
    bold
      ? /bold|粗/i.test(f.style) && !/semi|demi/i.test(f.style)
      : /regular|normal|常规|标准/i.test(f.style),
  );
  const normal = pool.find((f) => /regular|normal|常规|标准/i.test(f.style));
  const font = exact ?? normal ?? pool[0];
  return { font, syntheticBold: bold && !/bold|粗/i.test(font.style) };
}
