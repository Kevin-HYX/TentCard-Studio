import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { PDFDict, PDFDocument, PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { buildPdf } from '../../src/lib/layout/pdf';
import { defaultSpec, newCard, newProject } from '../../src/lib/domain/model';
import { calculate, Measure, pt } from '../../src/lib/layout/layout';
import { LocalFont, selectFont } from '../../src/lib/font/fonts';
import { parseFontData } from '../../src/lib/font/font-data';
const directory = process.env.NAMECARD_TEST_FONT_DIR ?? 'C:/Windows/Fonts';
const supported = existsSync(`${directory}/msyhbd.ttc`) && existsSync(`${directory}/arial.ttf`);
test('字体别名、粗体与缺失字体不会静默替换', () => {
  const fonts = [{ family: 'Microsoft YaHei', fullName: 'Microsoft YaHei Bold', postscriptName: 'MicrosoftYaHei-Bold', style: 'Bold' }, { family: 'Arial', fullName: 'Arial', postscriptName: 'ArialMT', style: 'Regular' }] as LocalFont[];
  assert.equal(selectFont(fonts, '微软雅黑', true).font.postscriptName, 'MicrosoftYaHei-Bold');
  assert.equal(selectFont(fonts, 'Arial', true).syntheticBold, true); assert.throws(() => selectFont(fonts, '不存在的字体', false), /缺少/);
});
test('实际本机中英文字体生成矢量 PDF：尺寸、页数、字体子集和双面方向', { skip: !supported }, async () => {
  const definitions = [ ['msyhbd.ttc', 'Microsoft YaHei', 'Bold', 'MicrosoftYaHei-Bold'], ['arial.ttf', 'Arial', 'Regular', 'ArialMT'] ];
  const fonts: LocalFont[] = [], parsed = new Map<string, ReturnType<typeof fontkit.create>>();
  for (const [file, family, style, postscriptName] of definitions) {
    const bytes = new Uint8Array(await readFile(`${directory}/${file}`)); const source = parseFontData(bytes, postscriptName); parsed.set(family, source);
    fonts.push({ family, fullName: family, style, postscriptName, blob: async () => new Blob([bytes]) });
  }
  const measure: Measure = (value, f) => { const source = parsed.get(f.family)!; const run = source.layout(value), scale = f.size / source.unitsPerEm; return { width: run.advanceWidth * scale, left: 0, right: 0, ascent: source.ascent * scale, descent: -source.descent * scale }; };
  const p = newProject('矢量 PDF 验收'); p.Cards = [newCard('云川科技', 'YUNCHUAN'), newCard('星桥设计', 'STARBRIDGE')];
  p.Spec.MaxFontPt = 42; p.Spec.EnglishMaxFontPt = 32;
  const layouts = p.Cards.map(c => calculate(c, p.Spec, measure)); assert.ok(layouts.every(l => l.fits));
  assert.ok(layouts.every(l => l.mainSize === 42 && l.englishSize === 32), 'PDF 使用独立的主次字号上限');
  const bytes = await buildPdf(p, layouts, fonts, measure); assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
  const doc = await PDFDocument.load(bytes); assert.equal(doc.getPageCount(), 2); assert.ok(Math.abs(doc.getPage(0).getWidth() - pt(210)) < .001); assert.ok(Math.abs(doc.getPage(0).getHeight() - pt(297)) < .001);
  let images = 0, fontStreams = 0, textStreams = 0, rotations = 0;
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (object instanceof PDFDict && (object.has(PDFName.of('FontFile2')) || object.has(PDFName.of('FontFile3')))) fontStreams++;
    if (!(object instanceof PDFRawStream)) continue;
    if (object.dict.get(PDFName.of('Subtype'))?.toString() === '/Image') images++;
    const decoded = new TextDecoder().decode(decodePDFRawStream(object).decode());
    if (decoded.includes('Tj')) { textStreams++; if (decoded.includes('-1 0 0 -1')) rotations++; }
  }
  assert.equal(images, 0, '禁止把图像嵌入 PDF 代替矢量'); assert.ok(fontStreams >= 2, '中英文字体需要嵌入'); assert.equal(textStreams, 2); assert.equal(rotations, 2);
  const out = new URL('../artifacts/web/', import.meta.url); await mkdir(out, { recursive: true }); await writeFile(new URL('矢量台卡验收.pdf', out), bytes);
  const invalid = structuredClone(p); invalid.Cards[0].Name = ''; const invalidLayouts = invalid.Cards.map(c => calculate(c, invalid.Spec, measure)); await assert.rejects(buildPdf(invalid, invalidLayouts, fonts, measure), /异常台卡.*主要名称不能为空/);
  p.Cards[0].Name = '😀'; await assert.rejects(buildPdf(p, p.Cards.map(c => calculate(c, p.Spec, measure)), fonts, measure), /缺少字符/);
});
