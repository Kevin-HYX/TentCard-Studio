import { COPY } from "@/config/copy";
import { cropSegments } from './print-layout';
import { CardProject, CardSpec } from '@/lib/domain/model';
import { CardLayout, Measure, elements, fontCss, paperSize, plan, pt } from './layout';
export function drawFace(ctx: CanvasRenderingContext2D, layout: CardLayout) {
  ctx.fillStyle = '#000'; ctx.textBaseline = 'alphabetic';
  for (const l of layout.lines) {
    ctx.font = fontCss({ family: l.font, bold: l.bold, size: l.size });
    let x = l.x; for (const e of elements(l.text)) { ctx.fillText(e, x, l.baseline); x += ctx.measureText(e).width + l.spacing; }
  }
}
export function drawCard(ctx: CanvasRenderingContext2D, s: CardSpec, layout: CardLayout, unfolded: boolean, fold = true) {
  const w = pt(s.WidthMm), h = pt(s.HeightMm);
  if (!unfolded) { drawFace(ctx, layout); return; }
  ctx.save(); ctx.translate(w, h); ctx.rotate(Math.PI); drawFace(ctx, layout); ctx.restore();
  ctx.save(); ctx.translate(0, h); drawFace(ctx, layout); ctx.restore();
  if (fold) { ctx.save(); ctx.strokeStyle = '#888'; ctx.lineWidth = .4; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(w, h); ctx.stroke(); ctx.restore(); }
}
export function canvasSetup(canvas: HTMLCanvasElement, width: number, height: number, pixels: number) {
  const scale = Math.min(pixels / width, 5000 / height);
  const pixelWidth = Math.max(1, Math.round(width * scale));
  const pixelHeight = Math.max(1, Math.round(height * scale));
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error(COPY.preview.noCanvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.scale(canvas.width / width, canvas.height / height); return ctx;
}
export function previewImage(s: CardSpec, layout: CardLayout) { const canvas = document.createElement('canvas'); drawCard(canvasSetup(canvas, pt(s.WidthMm), pt(s.HeightMm), 1000), s, layout, false); return canvas.toDataURL('image/png'); }
export function drawSheet(canvas: HTMLCanvasElement, p: CardProject, layouts: CardLayout[], page: number, pixels = 1000, orientation: 'print' | 'portrait-texture' = 'print') {
  const [w, h] = paperSize(p.Print);
  const rotate = orientation === 'portrait-texture' && p.Print.Landscape;
  const ctx = rotate ? canvasSetup(canvas, pt(h), pt(w), pixels * h / w) : canvasSetup(canvas, pt(w), pt(h), pixels);
  if (rotate) { ctx.translate(0, pt(w)); ctx.rotate(-Math.PI / 2); }
  drawSheetContent(ctx, p, layouts, page);
}
// 纸面和放大镜共用打印方向的点坐标，调用方只设置视窗变换。
export function drawSheetContent(ctx: CanvasRenderingContext2D, p: CardProject, layouts: CardLayout[], page: number) {
  const sheet = plan(p);
  const marks = cropSegments(p.Spec, p.Print);
  for (let slot = 0; slot < sheet.perPage; slot++) {
    const index = page * sheet.perPage + slot; if (index >= p.Cards.length) break;
    const x = pt(sheet.startX + slot % sheet.columns * (p.Spec.WidthMm + p.Print.GapMm)), y = pt(sheet.startY + Math.floor(slot / sheet.columns) * (2 * p.Spec.HeightMm + p.Print.GapMm));
    ctx.save(); ctx.translate(x, y); drawCard(ctx, p.Spec, layouts[index], true, p.Print.FoldLine);
    for (const line of marks) {
      ctx.strokeStyle = '#000'; ctx.lineWidth = line.width; ctx.beginPath();
      ctx.moveTo(pt(line.x1), pt(line.y1)); ctx.lineTo(pt(line.x2), pt(line.y2)); ctx.stroke();
    }
    ctx.restore();
  }
}
export function download(data: BlobPart, name: string, type: string) { const url = URL.createObjectURL(new Blob([data], { type })); const link = document.createElement('a'); link.href = url; link.download = name.replace(/[<>:"/\\|?*]/g, '_'); document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
