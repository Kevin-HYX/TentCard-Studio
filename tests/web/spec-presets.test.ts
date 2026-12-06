import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSpec, newProject, parseProject, parseSpec, validateSpec } from '../../src/lib/domain/model';
import { nextPresetName, sameSpec, saveSpecPreset } from '../../src/lib/domain/spec-presets';

test('另存拒绝同名及大小写冲突，更新必须明确选择原预设', () => {
  const original = { ...defaultSpec(), Name: 'Meeting' };
  assert.throws(() => saveSpecPreset([original], { ...original, Name: ' meeting ' }), /同名/);
  const updated = saveSpecPreset([original], { ...original, WidthMm: 180 }, 'Meeting');
  assert.equal(updated.length, 1); assert.equal(updated[0].WidthMm, 180); assert.equal(original.WidthMm, 150);
  assert.throws(() => saveSpecPreset([original], original, '不存在'), /原预设已删除/);
});

test('预设改名更新原位置，另存隔离原预设与草稿', () => {
  const a = { ...defaultSpec(), Name: 'A' }, b = { ...defaultSpec(), Name: 'B' };
  const draft = { ...a, Name: '  C  ', EnglishMaxFontPt: 42 };
  const renamed = saveSpecPreset([a, b], draft, 'A');
  assert.deepEqual(renamed.map(s => s.Name), ['C', 'B']);
  assert.throws(() => saveSpecPreset([a, b], { ...a, Name: 'b' }, 'A'), /同名/);
  const copied = saveSpecPreset([a, b], draft);
  draft.EnglishMaxFontPt = 80;
  assert.deepEqual(copied.map(s => s.Name), ['A', 'B', 'C']);
  assert.equal(copied[0].EnglishMaxFontPt, 28); assert.equal(copied[2].EnglishMaxFontPt, 42);
});

test('100 个预设时仍可更新改名，不能另存第 101 个', () => {
  const presets = Array.from({ length: 100 }, (_, i) => ({ ...defaultSpec(), Name: `规格 ${i}` }));
  const next = { ...defaultSpec(), Name: '更新名称' };
  assert.throws(() => saveSpecPreset(presets, next), /100/);
  assert.equal(saveSpecPreset(presets, next, '规格 0').length, 100);
  assert.equal(nextPresetName([{ ...defaultSpec(), Name: '新规格' }, { ...defaultSpec(), Name: '新规格 2' }]), '新规格 3');
});

test('旧项目和旧预设采用同一迁移规则，保留主要上限并补齐次要上限', () => {
  const legacy = { ...defaultSpec(), MaxFontPt: 54 } as Partial<ReturnType<typeof defaultSpec>>;
  delete legacy.EnglishMaxFontPt;
  const preset = parseSpec(legacy), project = parseProject({ ...newProject('旧项目'), Spec: legacy });
  assert.equal(preset.MaxFontPt, 54); assert.equal(preset.EnglishMaxFontPt, 28);
  assert.deepEqual(project.Spec, preset);
  project.Spec.EnglishMaxFontPt = 45;
  const roundtrip = parseProject(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(roundtrip, project);
  assert.equal(sameSpec(preset, roundtrip.Spec), false);
  assert.equal(sameSpec(preset, { ...preset }), true);
});

test('独立字号上限拒绝无效数据，显式非法新字段不会被默认值掩盖', () => {
  for (const value of [9, 161, NaN, Infinity, null, '28']) {
    assert.throws(() => parseSpec({ ...defaultSpec(), EnglishMaxFontPt: value }), /次要名称字号上限/);
  }
  for (const value of [10, 160]) validateSpec({ ...defaultSpec(), MaxFontPt: value, EnglishMaxFontPt: value });
  assert.throws(() => saveSpecPreset([], { ...defaultSpec(), Name: '  ' }), /规格名称/);
});
