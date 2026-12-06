import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { newProject, newCard, parseProject, validateProject } from '../../src/lib/domain/model';
import { cropSegments, normalizePrint, paperOptions, plan, printLimits } from '../../src/lib/layout/print-layout';
import { buildPdf } from '../../src/lib/layout/pdf';
import { canvasSetup, drawSheet } from '../../src/lib/layout/render';
import { CardLayout, pt } from '../../src/lib/layout/layout';

test('方向可用性包含裁切空间，自动切换到可用方向，均不可用时不缩小台卡', () => {
  const p = newProject('方向'); p.Spec.WidthMm = 220;
  assert.equal(printLimits(p.Spec, p.Print).fits, false);
  assert.equal(printLimits(p.Spec, { ...p.Print, Landscape: true }).fits, true);
  assert.equal(normalizePrint(p.Spec, p.Print).Landscape, true);
  p.Spec.WidthMm = 300;
  assert.equal(printLimits(p.Spec, normalizePrint(p.Spec, p.Print)).fits, false);
  assert.throws(() => plan(p), /210 × 297 mm.*300 × 200 mm.*即使零边距也无法容纳/);
  p.Spec.WidthMm = 207;
  assert.equal(printLimits(p.Spec, p.Print).fits, false);
  assert.equal(printLimits(p.Spec, { ...p.Print, CropMarks: false }).fits, true);
});

test('边距动态上限、裁切线最小留白和无可调区间均准确', () => {
  const p = newProject('边距');
  p.Print.MarginMm = 50;
  assert.equal(normalizePrint(p.Spec, p.Print).MarginMm, 30);
  p.Print.MarginMm = 0;
  assert.equal(normalizePrint(p.Spec, p.Print).MarginMm, 3);
  p.Print.CropLengthMm = 5;
  assert.equal(normalizePrint(p.Spec, p.Print).MarginMm, 6);
  p.Spec.WidthMm = 198;
  assert.equal(printLimits(p.Spec, p.Print).maxMargin, 6);
  assert.equal(printLimits(p.Spec, p.Print).minMargin, 6);
});

test('多张开关按最小安全间距判断，关闭后单张居中且不受间距影响', () => {
  const p = newProject('拼版'); p.Cards = Array.from({ length: 7 }, () => newCard());
  assert.equal(printLimits(p.Spec, p.Print).canMulti, false);
  p.Spec.WidthMm = 80; p.Spec.HeightMm = 45;
  assert.equal(printLimits(p.Spec, p.Print).canMulti, true);
  p.Print = normalizePrint(p.Spec, p.Print);
  assert.equal(plan(p).perPage, 6);
  p.Print.MultiPerPage = false; p.Print.GapMm = 0;
  assert.equal(plan(p).perPage, 1); assert.equal(plan(p).pages, 7);
  assert.equal(plan(p).startX, 65); assert.equal(plan(p).startY, 103.5);
  p.Print.GapMm = 30; assert.equal(plan(p).startX, 65);
});

test('扫描纸张、方向与标记组合：归一化幂等且可用的设置必定通过真实拼版', () => {
  let checked = 0;
  for (const Paper of ['A3', 'A4', 'A5'] as const) for (const Landscape of [true, false])
    for (const WidthMm of [30, 80, 145, 150, 200, 290, 400]) for (const HeightMm of [30, 45, 70, 100, 145, 210])
      for (const CropStyle of ['corners', 'border'] as const) for (const CropMarks of [true, false]) for (const MultiPerPage of [true, false]) {
        const p = newProject('边界'); p.Spec.WidthMm = WidthMm; p.Spec.HeightMm = HeightMm;
        p.Print = normalizePrint(p.Spec, { ...p.Print, Paper, Landscape, CropStyle, CropMarks, MultiPerPage, CropLengthMm: 8, GapMm: 0, MarginMm: 50 });
        assert.deepEqual(normalizePrint(p.Spec, p.Print), p.Print);
        const limits = printLimits(p.Spec, p.Print);
        if (limits.fits) {
          const sheet = plan(p);
          assert.ok(sheet.perPage >= 1);
          assert.ok(p.Print.MarginMm >= limits.minMargin && p.Print.MarginMm <= limits.maxMargin);
          assert.equal(MultiPerPage && limits.canMulti ? sheet.perPage >= 2 : sheet.perPage === 1, true);
          checked++;
        } else assert.throws(() => plan(p), /不会自动缩放台卡/);
      }
  assert.ok(checked > 500);
});

test('旧项目保持裁切样式，新设置保存往返，非法参数拒绝读取', () => {
  const p = newProject('兼容');
  assert.equal(cropSegments(p.Spec, p.Print).length, 8);
  p.Print = { ...p.Print, MultiPerPage: false, CropStyle: 'border', BorderWidthPt: 1.2, CropLengthMm: 4 };
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(p))).Print, p.Print);
  p.Print.CropLengthMm = 100; assert.throws(() => validateProject(p), /裁切线长度/);
});

test('三种裁切形式在 Canvas 与实际 PDF 中输出相同数量、坐标及粗细的矢量线', async () => {
  const p = newProject('标记'); p.Cards = [newCard('测试')]; p.Print.FoldLine = false;
  const layout: CardLayout = { lines: [], mainSize: 48, englishSize: 22, issues: [], fits: true };
  for (const style of ['none', 'corners', 'border'] as const) {
    p.Print = { ...p.Print, CropMarks: style !== 'none', CropStyle: style === 'border' ? 'border' : 'corners', CropLengthMm: 5, BorderWidthPt: 1.2 };
    const segments = cropSegments(p.Spec, p.Print), drawn: number[][] = [];
    let start: number[] = [], width = 0;
    const ctx = { fillStyle: '', strokeStyle: '', textBaseline: '', set lineWidth(v: number) { width = v; }, setTransform() {}, fillRect() {}, scale() {}, save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {}, moveTo(x: number, y: number) { start = [x, y]; }, lineTo(x: number, y: number) { drawn.push([...start, x, y, width]); }, stroke() {} };
    const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
    drawSheet(canvas, p, [layout], 0);
    assert.deepEqual(drawn, segments.map(s => [pt(s.x1), pt(s.y1), pt(s.x2), pt(s.y2), s.width]));
    const bytes = await buildPdf(p, [layout], [], () => { throw new Error('空排版无需字体'); });
    const pdf = await PDFDocument.load(bytes);
    let operators = '';
    for (const [, obj] of pdf.context.enumerateIndirectObjects()) if (obj instanceof PDFRawStream) operators += new TextDecoder().decode(decodePDFRawStream(obj).decode());
    assert.equal((operators.match(/^S$/gm) ?? []).length, segments.length);
    const sheet = plan(p);
    for (const s of segments) {
      assert.ok(operators.includes(`${s.width} w`));
      const x = pt(sheet.startX) + pt(s.x1), y = pt(297) - pt(sheet.startY) - pt(s.y1);
      assert.ok(operators.includes(`${x} ${y} m`));
    }
  }
});

test('换纸建议按能容纳当前裁切标记的最小纸型排列，同时考虑两个方向', () => {
  const project = newProject('换纸');
  const options = () => paperOptions(project.Spec, project.Print);
  const smallest = () => options().find(paper => paper.fits)?.Paper;
  assert.equal(smallest(), 'A4');
  assert.ok(options()[0].directions.every(direction => direction.singleMax < 0));
  project.Spec.WidthMm = 145;
  assert.equal(smallest(), 'A4');
  assert.ok(options()[0].directions.some(direction => direction.singleMax >= 0));
  project.Print.CropMarks = false;
  assert.equal(smallest(), 'A5');
  project.Spec.WidthMm = 250;
  assert.equal(smallest(), 'A4');
  project.Spec.WidthMm = 350;
  assert.equal(smallest(), 'A3');
  project.Spec.WidthMm = 450;
  assert.equal(smallest(), undefined);
});

test('画布同尺寸重画复用位图，每次清底前复位变换，只更新发生变化的像素维度', () => {
  const calls: unknown[][] = [];
  const context = {
    setTransform: (...args: number[]) => calls.push(['reset', ...args]),
    fillRect: (...args: number[]) => calls.push(['fill', ...args]),
    scale: (...args: number[]) => calls.push(['scale', ...args]),
  };
  let width = 0, height = 0;
  const canvas = {
    get width() { return width; }, set width(n) { width = n; calls.push(['width', n]); },
    get height() { return height; }, set height(n) { height = n; calls.push(['height', n]); },
    getContext: () => context,
  } as unknown as HTMLCanvasElement;
  canvasSetup(canvas, 100, 50, 200);
  calls.length = 0;
  canvasSetup(canvas, 100, 50, 200);
  assert.deepEqual(calls, [['reset', 1, 0, 0, 1, 0, 0], ['fill', 0, 0, 200, 100], ['scale', 2, 2]]);
  calls.length = 0;
  canvasSetup(canvas, 100, 60, 200);
  assert.deepEqual(calls, [['height', 120], ['reset', 1, 0, 0, 1, 0, 0], ['fill', 0, 0, 200, 120], ['scale', 2, 2]]);
});
