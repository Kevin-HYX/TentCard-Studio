import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { alignmentRatio, editableOverrides, createLayoutReader, calculate, elements, Measure, plan, pt, wrap } from '../../src/lib/layout/layout';
import { newWorkspace, parseWorkspace, defaultSpec, newCard, newProject, parseProject, parseProjectFile, parseSpec, validateProject, validateSpec } from '../../src/lib/domain/model';
import { importBlocker, mapSheet, parseCsv, readImport } from '../../src/lib/io/import';
import { COPY } from '../../src/config/copy';
import { userMessage, UserError } from '../../src/lib/user-error';
import { filterStudioCards } from '../../src/lib/state/studio-navigation';
import ExcelJS from 'exceljs';
const measure: Measure = (text, f) => ({ width: elements(text).reduce((w, c) => w + f.size * (/[^\u0000-\u00ff]/.test(c) ? 1 : .55), 0), left: 0, right: 0, ascent: f.size * .8, descent: f.size * .2 });
test('原有项目文件可直接导入，往返保持顺序、内容和规格', async () => {
  const raw = JSON.parse(await readFile(new URL('../artifacts/交流会示例.namecard', import.meta.url), 'utf8'));
  const p = parseProject(raw); assert.deepEqual(parseProject(JSON.parse(JSON.stringify(p))), p); assert.equal(p.Cards.length, 6); assert.equal(p.Cards[0].Name, '云川科技');
});
test('旧统一边距和独立英文参数按原规则读取', () => {
  const p = newProject('旧项目'); const raw = JSON.parse(JSON.stringify(p)); delete raw.Spec.HorizontalMarginMm; delete raw.Spec.TopMarginMm; delete raw.Spec.BottomMarginMm; raw.Spec.MarginMm = 6;
  const migrated = parseProject(raw).Spec;
  assert.equal(migrated.HorizontalMarginMm, 6); assert.equal(migrated.TopMarginMm, 6); assert.equal(migrated.BottomMarginMm, 6);
});

test('旧上下边距迁移为独立上下边距，新值优先且配置往返保持不等边距', () => {
  const legacy = JSON.parse(JSON.stringify(defaultSpec()));
  delete legacy.TopMarginMm; delete legacy.BottomMarginMm;
  legacy.MarginMm = 5; legacy.VerticalMarginMm = 9;
  const spec = parseSpec(legacy);
  assert.equal(spec.TopMarginMm, 9); assert.equal(spec.BottomMarginMm, 9);
  assert.equal('VerticalMarginMm' in spec, false);
  const partial = parseSpec({ ...legacy, TopMarginMm: 12.5 });
  assert.equal(partial.TopMarginMm, 12.5); assert.equal(partial.BottomMarginMm, 9);
  const project = newProject('不等上下边距', { ...spec, TopMarginMm: 8, BottomMarginMm: 12.5 });
  assert.deepEqual(parseProject(JSON.parse(JSON.stringify(project))), project);
});

test('独立上下边距严格校验，不用旧值覆盖显式非法新值', () => {
  for (const field of ['TopMarginMm', 'BottomMarginMm'] as const) {
    for (const value of [-1, 49, NaN, Infinity, null, '8']) {
      assert.throws(() => parseSpec({ ...defaultSpec(), VerticalMarginMm: 8, [field]: value }), /[上下]边距/);
    }
    validateSpec({ ...defaultSpec(), [field]: 0 });
    validateSpec({ ...defaultSpec(), [field]: 48 });
  }
});

test('不等上下边距分别限制排版范围，手动偏移按对应边界检查', () => {
  const card = newCard('张三');
  const spec = { ...defaultSpec(), TopMarginMm: 40, BottomMarginMm: 8 };
  const automatic = calculate(card, spec, measure);
  assert.ok(automatic.fits); assert.ok(automatic.mainSize < spec.MaxFontPt);
  for (const line of automatic.lines) {
    const metrics = measure(line.text, { family: line.font, bold: line.bold, size: line.size });
    assert.ok(line.baseline - metrics.ascent >= pt(spec.TopMarginMm) - .1);
    assert.ok(line.baseline + metrics.descent <= pt(spec.HeightMm - spec.BottomMarginMm) + .1);
  }
  card.Overrides = { MainSizePt: 72, EnglishSizePt: 20, LineHeight: 1.2, EnglishLineHeight: 1.2, LetterSpacingPt: 0, EnglishLetterSpacingPt: 0, OffsetXmm: 0, OffsetYmm: -15 };
  assert.equal(calculate(card, spec, measure).fits, false);
  assert.equal(calculate(card, { ...spec, TopMarginMm: 8, BottomMarginMm: 40 }, measure).fits, true);
  card.Overrides.OffsetYmm = 15;
  assert.equal(calculate(card, spec, measure).fits, true);
  assert.equal(calculate(card, { ...spec, TopMarginMm: 8, BottomMarginMm: 40 }, measure).fits, false);
});
test('无效结构、重复标识、未知版本、NaN 不写入项目', () => {
  const p = newProject('测试'); const c = newCard(); p.Cards = [c, c]; assert.throws(() => validateProject(p), /重复/);
  assert.throws(() => parseProject({ Version: 1 }), /缺少/); assert.throws(() => parseProject({ ...p, Version: 99 }), /版本/);
  assert.throws(() => validateSpec({ ...defaultSpec(), WidthMm: NaN })); assert.throws(() => validateSpec({ ...defaultSpec(), TopMarginMm: 100 }));
});
test('自动字号以 0.25pt 档位搜索，包含上限并适应尺寸', () => {
  const short = calculate(newCard('张三'), defaultSpec(), measure); assert.equal(short.mainSize, 72); assert.ok(short.fits);
  const c = newCard('台卡生成器测试名称'), a = calculate(c, { ...defaultSpec(), WidthMm: 100, HeightMm: 50 }, measure), b = calculate(c, { ...defaultSpec(), WidthMm: 110, HeightMm: 55 }, measure);
  assert.ok(a.fits && b.fits); assert.ok(b.mainSize > a.mainSize); assert.equal(b.mainSize * 4 % 1, 0);
});

test('主次字号上限各自生效，次要名称可超过原 28pt 和主要名称字号', () => {
  const card = newCard('张三', 'Li');
  const spec = { ...defaultSpec(), WidthMm: 200, HeightMm: 150, MaxFontPt: 40, EnglishMaxFontPt: 60 };
  const a = calculate(card, spec, measure);
  assert.ok(a.fits); assert.equal(a.mainSize, 40); assert.equal(a.englishSize, 60);
  const b = calculate(card, { ...spec, MaxFontPt: 24 }, measure);
  assert.equal(b.mainSize, 24); assert.equal(b.englishSize, 60);
  const c = calculate(card, { ...spec, EnglishMaxFontPt: 18 }, measure);
  assert.equal(c.mainSize, 40); assert.equal(c.englishSize, 18);
});

test('独立上限在窄小区域内共同适配，单名称不为缺失的次要名称预留空间', () => {
  const spec = { ...defaultSpec(), WidthMm: 100, HeightMm: 55, EnglishMaxFontPt: 50 };
  const dual = calculate(newCard('科技创新中心', 'Technology Innovation Center'), spec, measure);
  assert.ok(dual.fits, dual.issues.join('；'));
  assert.ok(dual.mainSize <= spec.MaxFontPt && dual.englishSize <= spec.EnglishMaxFontPt);
  assert.equal(dual.mainSize * 4 % 1, 0); assert.equal(dual.englishSize * 4 % 1, 0);
  const single = newCard('张三');
  assert.deepEqual(calculate(single, { ...spec, EnglishMaxFontPt: 10 }, measure).lines, calculate(single, { ...spec, EnglishMaxFontPt: 160 }, measure).lines);
  const overflow = calculate(newCard('很长的名称无法放入'), { ...defaultSpec(), WidthMm: 30, HeightMm: 20, HorizontalMarginMm: 12, TopMarginMm: 7, BottomMarginMm: 7 }, measure);
  assert.equal(overflow.fits, false); assert.ok(overflow.issues.includes('文字超出边距范围'));
});
test('长名称、显式换行、英文词组、数字零安全排版', () => {
  for (const name of ['张三', '中华人民共和国科技创新与产业发展合作交流中心', '云川科技\n研发中心', 'ABC (Shanghai) Co., Ltd.', '张三\n\n项目组', '0']) {
    const l = calculate(newCard(name, 'International Technology and Innovation Center'), defaultSpec(), measure); assert.ok(l.fits, `${name}: ${l.issues}`);
  }
});
test('文字元素不拆开组合字符和代理项，英文优先按词换行', () => {
  assert.deepEqual(elements('A\u0301😀中'), ['Á', '😀', '中']);
  assert.deepEqual(wrap('Alpha Beta', { family: 'Arial', bold: false, size: 10 }, 40, 0, measure), ['Alpha', 'Beta']);
});
test('手动微调保留并检查安全边界，空名称不能导出', () => {
  const c = newCard('云川科技'); c.Overrides = { MainSizePt: 42, EnglishSizePt: 22, LineHeight: 1.2, EnglishLineHeight: 1.4, LetterSpacingPt: 1, EnglishLetterSpacingPt: 3, OffsetXmm: 100, OffsetYmm: 0 };
  const l = calculate(c, defaultSpec(), measure); assert.equal(l.mainSize, 42); assert.ok(l.issues.includes('文字超出边距范围')); assert.equal(c.Overrides.OffsetXmm, 100);
  assert.ok(!calculate(newCard(''), defaultSpec(), measure).fits);
});
test('中英文间距按毫米变化，整体居中，无英文时不添加间距', () => {
  const c = newCard('云川科技', 'YUNCHUAN'); c.Overrides = { MainSizePt: 42, EnglishSizePt: 20, LineHeight: 1.2, EnglishLineHeight: 1.2, LetterSpacingPt: 0, EnglishLetterSpacingPt: 0, OffsetXmm: 0, OffsetYmm: 0 };
  const a = calculate(c, defaultSpec(), measure), b = calculate(c, { ...defaultSpec(), BilingualGapMm: 12 }, measure);
  assert.ok(Math.abs(b.lines[0].baseline - a.lines[0].baseline + pt(4)) < .001);
  assert.ok(Math.abs((b.lines[1].baseline - b.lines[0].baseline) - (a.lines[1].baseline - a.lines[0].baseline) - pt(8)) < .001);
  c.English = ''; assert.equal(calculate(c, defaultSpec(), measure).lines[0].baseline, calculate(c, { ...defaultSpec(), BilingualGapMm: 30 }, measure).lines[0].baseline);
});
test('上下黄金分割、自定义与规格跟随保持原有规则', () => {
  assert.equal(alignmentRatio(0), .5); assert.ok(Math.abs(alignmentRatio(1) + alignmentRatio(2) - 1) < .00001); assert.equal(alignmentRatio(3, 35), .35);
  const p = defaultSpec(), c = newCard('云川'); const a = calculate(c, p, measure); c.VerticalAlignmentOverride = 3; c.CustomCenterPercent = 60;
  const b = calculate(c, p, measure); assert.ok(Math.abs(b.lines[0].baseline - a.lines[0].baseline - pt(10)) < .001);
});
test('A4 默认一页一张，拼版居中，不缩放不合适的纸张', () => {
  const p = newProject('测试'); p.Cards = [newCard(), newCard(), newCard()]; const s = plan(p);
  assert.equal(s.perPage, 1); assert.equal(s.pages, 3); assert.equal(s.startX, 30); assert.equal(s.startY, 48.5);
  p.Spec.WidthMm = 300; assert.throws(() => plan(p), /不会自动缩放台卡/);
});
test('多张拼版分页和裁切间距检查', () => {
  const p = newProject('测试', { ...defaultSpec(), WidthMm: 80, HeightMm: 45, TopMarginMm: 5, BottomMarginMm: 5 }); p.Cards = Array.from({ length: 7 }, () => newCard());
  assert.equal(plan(p).perPage, 4); assert.equal(plan(p).pages, 2); p.Print.GapMm = 1; assert.throws(() => plan(p), /间距不少于 6 mm/); p.Print.MarginMm = 0; assert.throws(() => plan(p), /边距不少于 3 mm/);
});
test('CSV 引号、逗号、多行、零、空行、缺少名称逐项保留', () => {
  const sheet = parseCsv('\uFEFF名称,英文\r\n"云川,科技",YUNCHUAN\r\n"研发\n中心",Research\r\n0,Zero\r\n,Missing\r\n,,\r\n');
  const r = mapSheet(sheet, 0, 1); assert.equal(r.cards.length, 3); assert.equal(r.cards[0].Name, '云川,科技'); assert.equal(r.cards[1].Name, '研发\n中心'); assert.equal(r.cards[2].Name, '0'); assert.deepEqual(r.emptyRows, [5]); assert.equal(r.blankRows, 1);
  assert.throws(() => parseCsv('名称\n"未闭合')); assert.throws(() => mapSheet(sheet, -1, 0));
});
test('XLSX 多工作表、数字零与缓存公式结果', async () => {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet('交流会'); sheet.addRows([['名称', '英文'], ['云川科技', 'YUNCHUAN'], [0, 'ZERO'], [{ formula: '1+1', result: 2 }, 'TWO']]); workbook.addWorksheet('备用').addRow(['名称']);
  const bytes = await workbook.xlsx.writeBuffer(); const sheets = await readImport('名单.xlsx', new Uint8Array(bytes).buffer);
  assert.equal(sheets.length, 2); assert.deepEqual(mapSheet(sheets[0], 0, 1).cards.map(c => c.Name), ['云川科技', '0', '2']);
});
test('原程序的带命名空间前缀 Excel 文件可直接导入', async () => {
  const bytes = new Uint8Array(await readFile(new URL('../artifacts/示例名单.xlsx', import.meta.url)));
  const sheets = await readImport('原版名单.xlsx', bytes.buffer), result = mapSheet(sheets[0], 0, 1);
  assert.equal(sheets.length, 2); assert.equal(sheets[0].name, '交流会');
  assert.deepEqual(result.cards.map(c => c.Name), ['云川科技', '0']); assert.deepEqual(result.emptyRows, [4]);
});
test('Excel 显示格式保留前导零、百分比与日期', async () => {
  const workbook = new ExcelJS.Workbook(), sheet = workbook.addWorksheet('显示格式'); sheet.addRow(['名称', '英文']);
  sheet.getCell('A2').value = 7; sheet.getCell('A2').numFmt = '0000';
  sheet.getCell('A3').value = .25; sheet.getCell('A3').numFmt = '0%';
  sheet.getCell('A4').value = new Date('2026-11-13T00:00:00Z'); sheet.getCell('A4').numFmt = 'yyyy-mm-dd';
  const buffer = await workbook.xlsx.writeBuffer(), result = await readImport('显示格式.xlsx', new Uint8Array(buffer).buffer);
  assert.deepEqual(result[0].rows.slice(1).map(r => r[0]), ['0007', '25%', '2026-11-13']);
});
test('导入拒绝非 UTF-8、旧版格式和超量数据', async () => {
  await assert.rejects(readImport('名单.csv', new Uint8Array([0xff, 0xff]).buffer), /UTF-8/);
  await assert.rejects(readImport('名单.xls', new ArrayBuffer(0)), /xlsx/);
  assert.throws(() => parseCsv('名称\n' + '张三\n'.repeat(5001)), /5000/);
});

test('损坏的项目文件和 Excel 拒绝导入，保留异常原因并只显示对应中文提示', async () => {
  assert.throws(() => parseProjectFile('{'), (error: unknown) =>
    error instanceof UserError && error.cause instanceof SyntaxError && userMessage(error) === COPY.project.invalidFile);
  assert.throws(() => parseProjectFile('{}'), { message: COPY.validation.incompleteProject });
  await assert.rejects(readImport('broken.xlsx', new Uint8Array([1, 2, 3]).buffer), (error: unknown) =>
    error instanceof UserError && !!error.cause && userMessage(error) === COPY.import.parseFailed);
  assert.equal(userMessage(new Error('unknown failure')), COPY.app.operationFailed);
});

test('同一位置或相同 ID 的新卡使用自身排版，未修改的记录复用，规格与测量变更重新计算', () => {
  const spec = defaultSpec();
  const first = newCard('Alpha'), next = { ...first, Name: 'Beta' }, other = newCard('Gamma');
  const read = createLayoutReader(spec, measure);
  const original = [first, other].map(read);
  assert.deepEqual([next, other].map(read).map(l => l.lines[0].text), ['Beta', 'Gamma']);
  assert.strictEqual(read(other), original[1]);
  assert.strictEqual(read(first), original[0]);
  assert.notStrictEqual(read(next), original[0]);
  const resized = createLayoutReader({ ...spec, MaxFontPt: 20 }, measure)(first);
  assert.equal(resized.mainSize, 20);
  const fresh = createLayoutReader(spec, (value, font) => measure(value, font))(first);
  assert.notStrictEqual(fresh, original[0]);
});

test('导入确认与步骤状态使用同一阻断原因，覆盖跳过异常、空名单、追加和替换', () => {
  const result = mapSheet({ name: 'sheet', rows: [['name', 'alias'], ['A', ''], ['', 'B']] }, 0, 1);
  assert.equal(importBlocker(result, false, 0), COPY.import.emptyNames('3'));
  assert.equal(importBlocker(result, true, 4999), '');
  assert.equal(importBlocker(result, true, 5000), COPY.import.appendLimit(5000, 1));
  assert.equal(importBlocker(result, true, 0), '');
  assert.equal(importBlocker({ ...result, cards: [] }, true, 0), COPY.import.noValidRows);
});

test('空次要名称在 160 pt 上限下只改偏移，自动保存校验和项目文件往返保留数值', () => {
  const project = newProject('保存检查', { ...defaultSpec(), EnglishMaxFontPt: 160 });
  const card = newCard('甲');
  project.Cards.push(card);
  const layout = calculate(card, project.Spec, measure);
  card.Overrides = { ...editableOverrides(card, project.Spec, layout), OffsetXmm: 2 };
  assert.equal(card.Overrides.EnglishSizePt, 160);
  validateProject(project);
  assert.deepEqual(parseProjectFile(JSON.stringify(project)), project);
  card.Overrides.EnglishSizePt = 160.25;
  assert.throws(() => validateProject(project), UserError);
});

test('排版器返回业务问题，未知测量异常按原对象抛出并允许下一次正常计算', () => {
  const card = newCard('甲');
  const fault = new Error('measure failure');
  let broken = true;
  const read = createLayoutReader(defaultSpec(), (value, font) => {
    if (broken) throw fault;
    return measure(value, font);
  });
  assert.throws(() => read(card), error => error === fault);
  broken = false;
  assert.equal(read(card).fits, true);
  assert.equal(read({ ...card, Name: 'x'.repeat(2001) }).fits, false);
});

test('异常筛选只消费当前批次已完成部分，保留原索引且切项目时不借用旧结果', () => {
  const cards = [newCard('甲'), newCard('乙'), newCard('丙')];
  const layout = calculate(cards[0], defaultSpec(), measure);
  const progress = [layout, { ...layout, fits: false }];
  assert.deepEqual(filterStudioCards(cards, '', 1, []), []);
  assert.deepEqual(filterStudioCards(cards, '', 1, progress), [{ card: cards[1], index: 1 }]);
  assert.deepEqual(filterStudioCards(cards, '丙', 1, progress), []);
  assert.deepEqual(filterStudioCards([newCard('新项目')], '', 1, []), []);
});

test('工作区保留精简列表，旧存储使用缩略图，非法模式明确报错', () => {
  const { SidebarMode, ...previous } = newWorkspace('甲');
  assert.equal(parseWorkspace(previous).SidebarMode, 'thumbnail');
  assert.equal(parseWorkspace({ ...previous, SidebarMode: 'compact' }).SidebarMode, 'compact');
  assert.equal(SidebarMode, 'thumbnail');
  assert.throws(() => parseWorkspace({ ...previous, SidebarMode: null }), UserError);
});

test('立体标注按项目保存，旧工作区默认开启并拒绝非法值', () => {
  const { TentGuides, ...old } = newWorkspace('甲');
  assert.equal(TentGuides, true);
  assert.equal(parseWorkspace(old).TentGuides, true);
  for (const enabled of [true, false]) {
    const saved = JSON.stringify({ ...old, TentGuides: enabled, SelectedCardId: 'next', EditPreview: 2 });
    assert.equal(parseWorkspace(JSON.parse(saved)).TentGuides, enabled);
  }
  for (const invalid of [null, 0, 'false']) {
    assert.throws(() => parseWorkspace({ ...old, TentGuides: invalid }),
      e => e instanceof UserError && e.message === COPY.storage.damagedWorkspace);
  }
});
