import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import fontkit, { Font } from '@pdf-lib/fontkit';
export function parseFontData(bytes: Uint8Array, postscriptName: string): Font {
  const parsed = fontkit.create(bytes);
  if ('fonts' in parsed) {
    const font = (parsed.fonts as Font[]).find(f => f.postscriptName === postscriptName);
    if (!font) throw new UserError(COPY.font.missingCollectionFont(postscriptName));
    return font;
  }
  return parsed;
}
