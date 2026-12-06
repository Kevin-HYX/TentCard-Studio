import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { cropSegments } from './print-layout';
import { PDFDocument, PDFFont, PDFPage, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix, setTextRenderingMode, TextRenderingMode, setLineWidth } from 'pdf-lib';
import type { Font } from '@pdf-lib/fontkit';
import { parseFontData } from '@/lib/font/font-data';
import { CardProject, validateProject } from '@/lib/domain/model';
import { CardLayout, Measure, TextLine, elements, paperSize, plan, pt } from './layout';
import { LocalFont, selectFont } from '@/lib/font/fonts';

// 页面只写入字体文字和线条，不经过 Canvas、PNG 或 JPEG。
export async function buildPdf(project: CardProject, layouts: CardLayout[], fonts: LocalFont[], measure: Measure, progress: (n: number) => void = () => {}) {
  validateProject(project); if (!project.Cards.length) throw new UserError(COPY.print.noCardsToExport);
  if (layouts.length !== project.Cards.length) throw new UserError(COPY.print.layoutPending);
  const issues = layouts.flatMap((l, i) => l.issues.map(issue => COPY.print.cardIssue(i + 1, project.Cards[i].Name, issue)));
  if (issues.length) throw new UserError(COPY.print.correctCards(issues.slice(0, 5).join(COPY.app.issueSeparator)));
  const sheet = plan(project), [w, h] = paperSize(project.Print), pdf = await PDFDocument.create();
  pdf.setTitle(project.Name); pdf.setCreator(COPY.app.title);
  const embedded = new Map<string, { pdf: PDFFont; source: Font; synthetic: boolean }>();
  const key = (line: TextLine) => `${line.font}|${line.bold}`;
  for (const layout of layouts) for (const l of layout.lines) {
    if (!l.text) continue;
    if (!embedded.has(key(l))) {
      const selected = selectFont(fonts, l.font, l.bold);
      const bytes = new Uint8Array(await (await selected.font.blob()).arrayBuffer());
      const source = parseFontData(bytes, selected.font.postscriptName);
      // 指定字体集合中的确切字面，兼容本机 TTC 字体。
      pdf.registerFontkit({ create: () => source });
      const font = await pdf.embedFont(bytes, { subset: true, features: { kern: false, liga: false } });
      embedded.set(key(l), { pdf: font, source, synthetic: selected.syntheticBold });
    }
    const loaded = embedded.get(key(l))!;
    for (const character of Array.from(l.text)) if (!loaded.source.hasGlyphForCodePoint(character.codePointAt(0)!)) throw new UserError(COPY.print.missingGlyph(l.font, character));
  }
  function face(page: PDFPage, layout: CardLayout) {
    for (const l of layout.lines) {
      if (!l.text) continue; const loaded = embedded.get(key(l))!;
      page.pushOperators(pushGraphicsState());
      if (loaded.synthetic) page.pushOperators(setTextRenderingMode(TextRenderingMode.FillAndOutline), setLineWidth(l.size / 40));
      page.setFont(loaded.pdf);
      // 字素逐项放置，和浏览器预览使用同一坐标及字距，不丢失组合字符。
      let x = l.x;
      for (const char of elements(l.text)) {
        page.drawText(char, { x, y: -l.baseline, size: l.size, color: rgb(0, 0, 0) });
        x += measure(char, { family: l.font, bold: l.bold, size: l.size }).width + l.spacing;
      }
      page.pushOperators(popGraphicsState());
    }
  }
  for (let pageIndex = 0; pageIndex < sheet.pages; pageIndex++) {
    const page = pdf.addPage([pt(w), pt(h)]), cw = pt(project.Spec.WidthMm), ch = pt(project.Spec.HeightMm);
    for (let slot = 0; slot < sheet.perPage; slot++) {
      const index = pageIndex * sheet.perPage + slot; if (index >= layouts.length) break;
      const x = pt(sheet.startX + slot % sheet.columns * (project.Spec.WidthMm + project.Print.GapMm)), top = pt(sheet.startY + Math.floor(slot / sheet.columns) * (project.Spec.HeightMm * 2 + project.Print.GapMm));
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(-1, 0, 0, -1, x + cw, pt(h) - top - ch)); face(page, layouts[index]); page.pushOperators(popGraphicsState());
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(1, 0, 0, 1, x, pt(h) - top - ch)); face(page, layouts[index]); page.pushOperators(popGraphicsState());
      if (project.Print.FoldLine) page.drawLine({ start: { x, y: pt(h) - top - ch }, end: { x: x + cw, y: pt(h) - top - ch }, thickness: .4, color: rgb(.5, .5, .5), dashArray: [3, 3] });
      for (const line of cropSegments(project.Spec, project.Print)) {
        page.drawLine({ start: { x: x + pt(line.x1), y: pt(h) - top - pt(line.y1) }, end: { x: x + pt(line.x2), y: pt(h) - top - pt(line.y2) }, thickness: line.width });
      }
    }
    progress(Math.round((pageIndex + 1) / sheet.pages * 100));
    if (pageIndex % 5 === 0) await new Promise(r => setTimeout(r, 0));
  }
  return pdf.save();
}
