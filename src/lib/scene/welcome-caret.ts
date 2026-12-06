import { getCopy, getLocale } from "@/config/copy";
import type { CardRecord } from "@/lib/domain/model";
import { calculate, elements, pt, width, type FontStyle, type Measure, type TextLine } from "@/lib/layout/layout";
import { caretStops, staticWelcomeFrame, unbrokenText, welcomeSpec } from "./welcome-demo";

// 第二幕演示手动断行，每个显式段落都要先能完整放进一行。
function paragraphCap(text: string, font: FontStyle, spacing: number, available: number, measure: Measure) {
  const paragraphs = text.split("\n");
  let low = 40, high = font.size * 4;
  while (low < high) {
    const tick = Math.ceil((low + high) / 2);
    const trial = { ...font, size: tick / 4 };
    if (paragraphs.every(p => width(p, trial, spacing, measure) <= available)) low = tick;
    else high = tick - 1;
  }
  return low / 4;
}

export function prepareWelcomeEdit(record: CardRecord, measure: Measure, locale = getLocale()) {
  const still = staticWelcomeFrame(locale);
  const base = welcomeSpec(still.margin, still.center);
  const unbroken = unbrokenText(locale);
  const available = pt(base.WidthMm - 2 * base.HorizontalMarginMm);
  const split = getCopy(locale).empty.demo.multiline;
  const stages = [unbroken, { name: split.name, english: unbroken.english }, split].map(text => {
    const spec = { ...base,
      MaxFontPt: paragraphCap(text.name, { family: base.ChineseFont, bold: true, size: base.MaxFontPt }, base.ChineseLetterSpacingPt, available, measure),
      EnglishMaxFontPt: paragraphCap(text.english, { family: base.EnglishFont, bold: false, size: base.EnglishMaxFontPt }, base.EnglishLetterSpacingPt, available, measure),
    };
    const layout = calculate({ ...record, Name: text.name, English: text.english }, spec, measure);
    return { spec, layout, text };
  });

  function anchor(line: TextLine, prefix: string) {
    const font = { family: line.font, bold: line.bold, size: line.size };
    const { ascent, descent } = measure("国Hg", font);
    // 跟 drawFace 使用相同的逐字 advance；整串 measureText 会引入不同的字偶距。
    const x = elements(prefix).reduce((x, glyph) => x + measure(glyph, font).width + line.spacing, line.x);
    return { x: 100 * x / pt(base.WidthMm), y: 100 * (line.baseline - ascent) / pt(base.HeightMm),
      height: 100 * (ascent + descent) / pt(base.HeightMm) };
  }
  const [one, primarySplit, both] = stages.map(stage => stage.layout.lines);
  const points = [
    anchor(one[1], one[1].text), anchor(one[0], split.name.split("\n")[0]),
    anchor(primarySplit[1], ""), anchor(primarySplit[2], split.english.split("\n")[0]), anchor(both[3], ""),
  ];
  function caretAt(position: number) {
    const index = Math.min(Math.floor(position), caretStops.secondaryStart);
    const start = points[index], end = points[Math.min(index + 1, caretStops.secondaryStart)];
    const t = position - index;
    return { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t,
      height: start.height + (end.height - start.height) * t, opacity: Math.min(1, caretStops.faded - position) };
  }
  return { stages, caretAt };
}
