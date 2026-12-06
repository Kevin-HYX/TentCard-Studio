import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { CardProject, CardSpec, PrintSpec, validatePrint, validateSpec } from '@/lib/domain/model';

export function paperSize(p: PrintSpec) {
  const sizes = { A4: [210, 297], A3: [297, 420], A5: [148, 210] };
  const [w, h] = sizes[p.Paper];
  return p.Landscape ? [h, w] : [w, h];
}
const down = (n: number) => Math.floor((n + 1e-8) * 10) / 10;
const up = (n: number) => Math.ceil((n - 1e-8) * 10) / 10;
export const cropStyle = (p: PrintSpec) => !p.CropMarks ? 'none' : p.CropStyle ?? 'corners';
export function markSpace(p: PrintSpec) {
  return cropStyle(p) === 'corners' ? (p.CropLengthMm ?? 2) + 1 : cropStyle(p) === 'border' ? up((p.BorderWidthPt ?? .4) * 25.4 / 72 / 2) : 0;
}
function grid(s: CardSpec, p: PrintSpec, margin: number, gap: number) {
  const [w, h] = paperSize(p);
  return { columns: Math.max(0, Math.floor((w - 2 * margin + gap + 1e-8) / (s.WidthMm + gap))), rows: Math.max(0, Math.floor((h - 2 * margin + gap + 1e-8) / (2 * s.HeightMm + gap))) };
}
export function printLimits(s: CardSpec, p: PrintSpec) {
  const [w, h] = paperSize(p), minMargin = markSpace(p), minGap = 2 * minMargin;
  const singleMax = down(Math.min(50, (w - s.WidthMm) / 2, (h - 2 * s.HeightMm) / 2));
  const fits = singleMax >= minMargin;
  const available = grid(s, p, minMargin, minGap);
  const canMulti = fits && available.columns * available.rows > 1;
  const maxGap = down(Math.min(30, Math.max(
    available.columns >= 2 ? w - 2 * minMargin - 2 * s.WidthMm : -1,
    available.rows >= 2 ? h - 2 * minMargin - 4 * s.HeightMm : -1,
  )));
  const gap = Math.max(minGap, Math.min(maxGap, p.GapMm));
  const packed = canMulti && p.MultiPerPage !== false ? grid(s, p, minMargin, gap) : { columns: 1, rows: 1 };
  // 边距上限保留当前间距下的最大拼版容量，不因调大边距额外增加页数。
  const maxMargin = fits ? down(Math.min(50, (w - packed.columns * s.WidthMm - (packed.columns - 1) * gap) / 2, (h - packed.rows * s.HeightMm * 2 - (packed.rows - 1) * gap) / 2)) : singleMax;
  const direction = p.Landscape ? COPY.print.landscape : COPY.print.portrait;
  const reason = fits ? '' : COPY.print.paperTooSmall(
    p.Paper, direction, COPY.print.paperDimensions(w, h), COPY.print.paperDimensions(s.WidthMm, s.HeightMm * 2),
    singleMax < 0 ? COPY.print.noFitAtZero : COPY.print.cropSpace(minMargin),
    singleMax >= 0 ? COPY.print.shortenMarks : '',
  );
  return { fits, singleMax, reason, minMargin, maxMargin, minGap, maxGap, canMulti };
}
export function paperOptions(spec: CardSpec, print: PrintSpec) {
  return (['A5', 'A4', 'A3'] as const).map(Paper => {
    const directions = [false, true].map(Landscape => printLimits(spec, { ...print, Paper, Landscape }));
    return { Paper, directions, fits: directions.some(direction => direction.fits) };
  });
}
export function normalizePrint(s: CardSpec, original: PrintSpec): PrintSpec {
  const p = { ...original };
  let limits = printLimits(s, p);
  if (!limits.fits && printLimits(s, { ...p, Landscape: !p.Landscape }).fits) {
    p.Landscape = !p.Landscape;
    limits = printLimits(s, p);
  }
  if (!limits.fits) return p;
  if (limits.canMulti && p.MultiPerPage !== false) p.GapMm = Math.max(limits.minGap, Math.min(limits.maxGap, p.GapMm));
  limits = printLimits(s, p);
  p.MarginMm = Math.max(limits.minMargin, Math.min(limits.maxMargin, p.MarginMm));
  return p;
}
export function plan(p: CardProject) {
  validateSpec(p.Spec); validatePrint(p.Print);
  const s = p.Spec, print = p.Print, [w, h] = paperSize(print), limits = printLimits(s, print);
  if (!limits.fits) throw new UserError(limits.reason);
  if (print.MarginMm < limits.minMargin) throw new UserError(COPY.print.minimumMargin(limits.minMargin));
  let { columns, rows } = grid(s, print, print.MarginMm, print.GapMm);
  if (columns < 1 || rows < 1) throw new UserError(COPY.print.excessiveMargin(print.MarginMm, s.WidthMm, s.HeightMm * 2, limits.maxMargin));
  if (print.MultiPerPage === false) { columns = 1; rows = 1; }
  const perPage = columns * rows;
  if (perPage > 1 && print.GapMm < limits.minGap) throw new UserError(COPY.print.minimumGap(limits.minGap));
  return { columns, rows, perPage, pages: Math.ceil(p.Cards.length / perPage), startX: (w - columns * s.WidthMm - (columns - 1) * print.GapMm) / 2, startY: (h - rows * s.HeightMm * 2 - (rows - 1) * print.GapMm) / 2 };
}
// 预览和 PDF 共用以毫米表示的线段，确保标记样式与尺寸一致。
export function cropSegments(s: CardSpec, p: PrintSpec) {
  const style = cropStyle(p), w = s.WidthMm, h = s.HeightMm * 2;
  const lines: { x1: number; y1: number; x2: number; y2: number; width: number }[] = [];
  const add = (x1: number, y1: number, x2: number, y2: number, width: number) => lines.push({ x1, y1, x2, y2, width });
  if (style === 'border') {
    const width = p.BorderWidthPt ?? .4;
    add(0, 0, w, 0, width); add(w, 0, w, h, width); add(w, h, 0, h, width); add(0, h, 0, 0, width);
  } else if (style === 'corners') {
    const length = p.CropLengthMm ?? 2;
    for (const x of [0, w]) for (const y of [0, h]) {
      const dx = x ? 1 : -1, dy = y ? 1 : -1;
      add(x + dx * .6, y, x + dx * (.6 + length), y, .4);
      add(x, y + dy * .6, x, y + dy * (.6 + length), .4);
    }
  }
  return lines;
}
