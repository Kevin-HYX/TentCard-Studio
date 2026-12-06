import { getLocale } from "@/config/copy";

export const fontNames: Record<string, string> = {
  DengXian: "等线",
  NSimSun: "新宋体",
  FZShuTi: "方正舒体",
  FZYaoTi: "方正姚体",
  STKaiti: "华文楷体",
  STSong: "华文宋体",
  STHeiti: "华文黑体",
  STXihei: "华文细黑",
  STZhongsong: "华文中宋",
  STXingkai: "华文行楷",
  STLiti: "华文隶书",
  STHupo: "华文琥珀",
  "Microsoft YaHei": "微软雅黑",
  "Microsoft YaHei UI": "微软雅黑 UI",
  SimSun: "宋体",
  SimHei: "黑体",
  KaiTi: "楷体",
  FangSong: "仿宋",
  "PingFang SC": "苹方-简",
  "Heiti SC": "黑体-简",
  "Noto Sans CJK SC": "思源黑体",
  "Noto Serif CJK SC": "思源宋体",
};
const englishNames = new Map(Object.entries(fontNames).map(([en, zh]) => [zh, en]));
export function fontLabel(family: string, locale = getLocale()) {
  return locale === "en" ? englishNames.get(family) ?? family : fontNames[family] ?? family;
}
export function fontIdentity(family: string) {
  return fontLabel(family.trim(), "en").toLowerCase().replace(/\s+/g, "");
}
export function fontMatches(family: string, search: string) {
  const aliases = Object.entries(fontNames)
    .filter(
      ([key, value]) =>
        fontIdentity(key) === fontIdentity(family) || value === family,
    )
    .flat();
  const haystack = [family, fontLabel(family), ...aliases]
    .join(" ")
    .toLowerCase()
    .replace(/\s+/g, "");
  return search
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((part) => haystack.includes(part));
}
export function uniqueFonts(families: string[]) {
  const seen = new Set<string>();
  return families.filter((f) => {
    const key = fontIdentity(f);
    if (!f.trim() || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function rememberFont(recent: string[], family: string) {
  return [
    family,
    ...recent.filter((f) => fontIdentity(f) !== fontIdentity(family)),
  ].slice(0, 8);
}
