import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultSpec, newCard, type CardSpec } from "../../src/lib/domain/model";
import { applySpecOverrides, specOverrideImpact, type OverrideDimension } from "../../src/lib/domain/spec-apply";

const initial = defaultSpec();
const adjusted = {
  ...newCard(), ChineseFontOverride: "SimHei", EnglishFontOverride: "Arial",
  VerticalAlignmentOverride: 3 as const, CustomCenterPercent: 72,
  Overrides: { MainSizePt: 32, EnglishSizePt: 12, LineHeight: 1.4, EnglishLineHeight: null,
    LetterSpacingPt: 1, EnglishLetterSpacingPt: null, OffsetXmm: 6, OffsetYmm: 4 },
};

test("尺寸、边距、主次间距与非自定义对齐的中心值不触发微调冲突", () => {
  const next = { ...initial, WidthMm: 180, HeightMm: 120, TopMarginMm: 12, BottomMarginMm: 9,
    HorizontalMarginMm: 10, BilingualGapMm: 7, CustomCenterPercent: 25 };
  assert.deepEqual(specOverrideImpact([adjusted], initial, next), { dimensions: [], affectedCount: 0 });
});

test("逐项识别字体、对齐与六个排版参数，仅对命中台卡计数", () => {
  const changes: [OverrideDimension, Partial<CardSpec>][] = [
    ["chineseFont", { ChineseFont: "SimSun" }], ["englishFont", { EnglishFont: "Georgia" }],
    ["alignment", { VerticalAlignment: 2 }], ["typography", { MaxFontPt: 65 }],
    ["typography", { EnglishMaxFontPt: 30 }], ["typography", { ChineseLetterSpacingPt: 1 }],
    ["typography", { EnglishLetterSpacingPt: 1 }], ["typography", { ChineseLineHeight: 1.5 }],
    ["typography", { EnglishLineHeight: 1.5 }],
  ];
  for (const [key, patch] of changes) {
    const next = { ...initial, ...patch };
    assert.deepEqual(specOverrideImpact([adjusted, newCard()], initial, next), { dimensions: [key], affectedCount: 1 });
    assert.deepEqual(specOverrideImpact([newCard()], initial, next), { dimensions: [], affectedCount: 0 });
  }
  const custom = { ...initial, VerticalAlignment: 3 as const };
  assert.deepEqual(specOverrideImpact([adjusted], custom, { ...custom, CustomCenterPercent: 42 }), { dimensions: ["alignment"], affectedCount: 1 });
});

test("切换至未编辑的另一预设也与项目原规格比较，同一卡跨维度只计一次", () => {
  const preset = { ...initial, Name: "Preset B", ChineseFont: "SimSun", EnglishFont: "Georgia", VerticalAlignment: 2 as const };
  const cards = [adjusted, { ...newCard(), EnglishFontOverride: "Cambria" }, newCard()];
  assert.deepEqual(specOverrideImpact(cards, initial, preset), { dimensions: ["chineseFont", "englishFont", "alignment"], affectedCount: 2 });
});

test("保留时复用原名单；覆盖时仅清理命中字段，保留其余设置与未命中记录引用", () => {
  const untouched = { ...newCard(), CustomCenterPercent: 40 };
  const cards = [adjusted, untouched];
  assert.equal(applySpecOverrides(cards, []), cards);
  const resets = {
    chineseFont: { ChineseFontOverride: null }, englishFont: { EnglishFontOverride: null },
    alignment: { VerticalAlignmentOverride: null, CustomCenterPercent: 50 }, typography: { Overrides: null },
  };
  for (const key of Object.keys(resets) as OverrideDimension[]) {
    const result = applySpecOverrides(cards, [key]);
    assert.deepEqual(result[0], { ...adjusted, ...resets[key] });
    assert.equal(result[1], untouched);
    if (key !== "typography") assert.equal(result[0].Overrides, adjusted.Overrides);
  }
  const [both] = applySpecOverrides(cards, ["alignment", "typography"]);
  assert.deepEqual(both, { ...adjusted, ...resets.alignment, ...resets.typography });
  assert.equal(adjusted.CustomCenterPercent, 72);
  assert.equal(adjusted.Overrides.OffsetXmm, 6);
});
