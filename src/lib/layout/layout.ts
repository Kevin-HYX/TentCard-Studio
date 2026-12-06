import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { CardProject, CardRecord, CardSpec, TextOverrides, validateCard, validatePrint, validateSpec } from '@/lib/domain/model';
export const pt = (mm: number) => mm * 72 / 25.4;
const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' });
export const elements = (s: string) => Array.from(segmenter.segment(s), x => x.segment);
export interface FontStyle { family: string; bold: boolean; size: number }
export interface Metrics { width: number; left: number; right: number; ascent: number; descent: number }
export type Measure = (text: string, font: FontStyle) => Metrics;
export interface TextLine { text: string; x: number; baseline: number; size: number; font: string; bold: boolean; spacing: number }
export interface CardLayout { lines: TextLine[]; mainSize: number; englishSize: number; issues: string[]; fits: boolean }
export function editableOverrides(card: CardRecord, spec: CardSpec, layout: CardLayout): TextOverrides {
  return card.Overrides ?? {
    MainSizePt: layout.mainSize, EnglishSizePt: layout.englishSize,
    LineHeight: spec.ChineseLineHeight, EnglishLineHeight: spec.EnglishLineHeight,
    LetterSpacingPt: spec.ChineseLetterSpacingPt, EnglishLetterSpacingPt: spec.EnglishLetterSpacingPt,
    OffsetXmm: 0, OffsetYmm: 0,
  };
}
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const fontCss = (f: FontStyle) => `${f.bold ? '700' : '400'} ${f.size}px ${JSON.stringify(f.family)}`;
export function canvasMeasure(): Measure {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) throw new UserError(COPY.validation.measureUnavailable);
  const cache = new Map<string, Metrics>();
  return (value, font) => {
    const key = `${fontCss(font)}|${value}`; const old = cache.get(key); if (old) return old;
    ctx.font = fontCss(font); const m = ctx.measureText(value); const sample = ctx.measureText('国Hg');
    const result = { width: m.width, left: -m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight,
      ascent: sample.fontBoundingBoxAscent ?? sample.actualBoundingBoxAscent, descent: sample.fontBoundingBoxDescent ?? sample.actualBoundingBoxDescent };
    if (cache.size > 20000) cache.clear(); cache.set(key, result); return result;
  };
}
export function width(value: string, f: FontStyle, spacing: number, measure: Measure) {
  const chars = elements(value); if (!chars.length) return 0;
  const first = measure(chars[0], f), last = measure(chars.at(-1)!, f);
  return chars.reduce((sum, c) => sum + measure(c, f).width, 0) + (chars.length - 1) * spacing + Math.max(0, last.right - last.width) - Math.min(0, first.left);
}
export function wrap(text: string, f: FontStyle, maxWidth: number, spacing: number, measure: Measure) {
  if (!text) return [];
  const result: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (!paragraph) { result.push(''); continue; }
    const chars = elements(paragraph), metrics = chars.map(c => measure(c, f)); let start = 0;
    while (start < chars.length) {
      let take = 0, advance = 0;
      while (start + take < chars.length) {
        const m = metrics[start + take], next = advance + m.width + (take ? spacing : 0);
        const measured = next + Math.max(0, m.right - m.width) - Math.min(0, metrics[start].left);
        if (take && measured > maxWidth) break;
        advance = next; take++;
      }
      if (start + take < chars.length) for (let i = take - 1; i > 0; i--) if (/^\s+$/.test(chars[start + i])) { take = i + 1; break; }
      result.push(chars.slice(start, start + take).join('').trimEnd()); start += take;
      while (start < chars.length && /^\s+$/.test(chars[start])) start++;
    }
  }
  return result;
}
export function alignmentRatio(strategy: number, custom = 50) {
  switch (strategy) { case 0: return .5; case 1: return (3 - Math.sqrt(5)) / 2; case 2: return (Math.sqrt(5) - 1) / 2; case 3: return custom / 100; default: throw new UserError(COPY.validation.invalidStrategy); }
}
export function calculate(c: CardRecord, s: CardSpec, measure: Measure): CardLayout {
  validateSpec(s); validateCard(c);
  const issues: string[] = []; if (!c.Name.trim()) issues.push(COPY.validation.emptyPrimary);
  const cn: FontStyle = { family: c.ChineseFontOverride ?? s.ChineseFont, bold: true, size: s.MaxFontPt };
  const en: FontStyle = { family: c.EnglishFontOverride ?? s.EnglishFont, bold: false, size: s.EnglishMaxFontPt };
  const o = c.Overrides, spacing = o?.LetterSpacingPt ?? s.ChineseLetterSpacingPt, enSpacing = o ? o.EnglishLetterSpacingPt ?? o.LetterSpacingPt : s.EnglishLetterSpacingPt;
  const lineHeight = o?.LineHeight ?? s.ChineseLineHeight, enLineHeight = o ? o.EnglishLineHeight ?? o.LineHeight : s.EnglishLineHeight;
  const center = pt(s.HeightMm) * alignmentRatio(c.VerticalAlignmentOverride ?? s.VerticalAlignment, c.VerticalAlignmentOverride === null ? s.CustomCenterPercent : c.CustomCenterPercent);
  const availableWidth = pt(s.WidthMm - 2 * s.HorizontalMarginMm), availableHeight = 2 * Math.max(0, Math.min(center - pt(s.TopMarginMm), pt(s.HeightMm - s.BottomMarginMm) - center));
  const block = (lines: string[], f: FontStyle, lh: number) => { const m = measure('国Hg', f); return lines.length ? (m.ascent + m.descent) * (1 + (lines.length - 1) * lh) : 0; };
  if (o) { cn.size = o.MainSizePt; en.size = o.EnglishSizePt; }
  else {
    let bestScore = -1, bestSize = 10, bestEnglishSize = 9;
    const fits = (maxLines: number) => {
      const a = wrap(c.Name, cn, availableWidth, spacing, measure), b = wrap(c.English, en, availableWidth, enSpacing, measure);
      const h = block(a, cn, lineHeight) + block(b, en, enLineHeight) + (a.length && b.length ? pt(s.BilingualGapMm) : 0);
      return a.length <= maxLines && b.length <= 3 && h <= availableHeight && a.every(t => width(t, cn, spacing, measure) <= availableWidth) && b.every(t => width(t, en, enSpacing, measure) <= availableWidth);
    };
    for (let maxLines = 1; maxLines <= 3; maxLines++) {
      // 先按各自上限共同缩小到可容纳的区域，再分别利用剩余空间。
      const ticks = Math.ceil(Math.max(s.MaxFontPt, s.EnglishMaxFontPt) * 4);
      let low = 0, high = ticks, fitted = -1;
      while (low <= high) {
        const tick = Math.floor((low + high) / 2);
        cn.size = Math.max(10, Math.floor(s.MaxFontPt * tick / ticks * 4) / 4);
        en.size = Math.max(9, Math.floor(s.EnglishMaxFontPt * tick / ticks * 4) / 4);
        if (fits(maxLines)) { fitted = tick; low = tick + 1; } else high = tick - 1;
      }
      if (fitted < 0) continue;
      cn.size = Math.max(10, Math.floor(s.MaxFontPt * fitted / ticks * 4) / 4);
      en.size = Math.max(9, Math.floor(s.EnglishMaxFontPt * fitted / ticks * 4) / 4);
      for (const [font, cap] of [[cn, s.MaxFontPt], [en, s.EnglishMaxFontPt]] as const) {
        let lo = Math.round(font.size * 4), hi = Math.floor(cap * 4), best = lo;
        while (lo <= hi) {
          const tick = Math.floor((lo + hi) / 2); font.size = tick / 4;
          if (fits(maxLines)) { best = tick; lo = tick + 1; } else hi = tick - 1;
        }
        font.size = best / 4;
      }
      const score = cn.size * .82 ** (maxLines - 1);
      if (score > bestScore) { bestScore = score; bestSize = cn.size; bestEnglishSize = en.size; }
    }
    cn.size = bestSize; en.size = bestEnglishSize;
  }
  const a = wrap(c.Name, cn, availableWidth, spacing, measure), b = wrap(c.English, en, availableWidth, enSpacing, measure);
  const mainHeight = block(a, cn, lineHeight), gap = a.length && b.length ? pt(s.BilingualGapMm) : 0;
  const top = center - (mainHeight + gap + block(b, en, enLineHeight)) / 2 + pt(o?.OffsetYmm ?? 0), lines: TextLine[] = [];
  function add(texts: string[], f: FontStyle, y: number, sp: number, lh: number) {
    const m = measure('国Hg', f);
    texts.forEach((t, i) => {
      const x = (pt(s.WidthMm) - width(t, f, sp, measure)) / 2 + pt(o?.OffsetXmm ?? 0), baseline = y + m.ascent + i * (m.ascent + m.descent) * lh;
      lines.push({ text: t, x, baseline, size: f.size, font: f.family, bold: f.bold, spacing: sp });
      if (x < pt(s.HorizontalMarginMm) - .1 || x + width(t, f, sp, measure) > pt(s.WidthMm - s.HorizontalMarginMm) + .1 || baseline - m.ascent < pt(s.TopMarginMm) - .1 || baseline + m.descent > pt(s.HeightMm - s.BottomMarginMm) + .1) if (!issues.includes(COPY.validation.outsideBounds)) issues.push(COPY.validation.outsideBounds);
    });
  }
  add(a, cn, top, spacing, lineHeight); add(b, en, top + mainHeight + gap, enSpacing, enLineHeight);
  return { lines, mainSize: cn.size, englishSize: en.size, issues, fits: !issues.length };
}
export { paperSize, plan } from './print-layout';

// 缓存的作用域由规格和字体测量器决定，同一作用域只按台卡记录引用复用。
export function createLayoutReader(spec: CardSpec, measure: Measure) {
  const cache = new WeakMap<CardRecord, CardLayout>();
  function read(card: CardRecord): CardLayout {
    const cached = cache.get(card);
    if (cached) return cached;
    let layout: CardLayout;
    try {
      layout = calculate(card, spec, measure);
    } catch (error) {
      if (!(error instanceof UserError)) throw error;
      layout = { lines: [], mainSize: spec.MaxFontPt, englishSize: spec.EnglishMaxFontPt, fits: false, issues: [error.message] };
    }
    cache.set(card, layout);
    return layout;
  }
  // A cold batch starts empty. During a running batch, keep its measured prefix
  // and fill small edits within it before the sliced layout loop resumes.
  function readBatch(cards: CardRecord[]): CardLayout[] {
    let missing = 0, measuredEnd = 0;
    for (let index = 0; index < cards.length; index++) {
      if (cache.has(cards[index])) measuredEnd = index + 1;
      else if (++missing > 8) return cards.slice(0, measuredEnd).map(read);
    }
    return cards.map(read);
  }
  return Object.assign(read, { readBatch });
}
