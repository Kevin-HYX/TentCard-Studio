import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
export type Alignment = 0 | 1 | 2 | 3;
export interface CardSpec {
  Name: string; WidthMm: number; HeightMm: number; MarginMm: number;
  HorizontalMarginMm: number; TopMarginMm: number; BottomMarginMm: number;
  ChineseFont: string; EnglishFont: string; MaxFontPt: number; EnglishMaxFontPt: number;
  ChineseLetterSpacingPt: number; EnglishLetterSpacingPt: number;
  ChineseLineHeight: number; EnglishLineHeight: number;
  CustomCenterPercent: number; BilingualGapMm: number; VerticalAlignment: Alignment;
}
export interface TextOverrides {
  MainSizePt: number; EnglishSizePt: number; LineHeight: number;
  EnglishLineHeight: number | null; LetterSpacingPt: number;
  EnglishLetterSpacingPt: number | null; OffsetXmm: number; OffsetYmm: number;
}
export interface CardRecord {
  Id: string; Name: string; English: string; Overrides: TextOverrides | null;
  VerticalAlignmentOverride: Alignment | null; CustomCenterPercent: number;
  ChineseFontOverride: string | null; EnglishFontOverride: string | null;
}
export interface PrintSpec { Paper: 'A4' | 'A3' | 'A5'; Landscape: boolean; MarginMm: number; GapMm: number; CropMarks: boolean; FoldLine: boolean; MultiPerPage?: boolean; CropStyle?: 'corners' | 'border'; CropLengthMm?: number; BorderWidthPt?: number }
export interface CardProject { Version: number; Name: string; Spec: CardSpec; Print: PrintSpec; Cards: CardRecord[] }
export interface Entry { Id: string; Project: CardProject; SavedAt: string }
export const MAX_SPEC_FONT_PT = 160;
export interface Workspace { Name: string; IsCurrent: boolean; SelectedCardId: string | null; SidebarMode: "thumbnail" | "compact"; Grid: boolean; TentGuides: boolean; EditPreview: number; GridPreview: number; Search: string; Filter: number; EnglishEditing: boolean; PrintPage: number; ReplaceImport: boolean; SkipInvalid: boolean }
export const defaultSpec = (): CardSpec => ({ Name: COPY.spec.defaultName, WidthMm: 150, HeightMm: 100, MarginMm: 8, HorizontalMarginMm: 8, TopMarginMm: 8, BottomMarginMm: 8, ChineseFont: 'Microsoft YaHei', EnglishFont: 'Arial', MaxFontPt: 72, EnglishMaxFontPt: 28, ChineseLetterSpacingPt: 0, EnglishLetterSpacingPt: 0, ChineseLineHeight: 1.2, EnglishLineHeight: 1.2, CustomCenterPercent: 50, BilingualGapMm: 4, VerticalAlignment: 0 });
export const defaultPrint = (): PrintSpec => ({ Paper: 'A4', Landscape: false, MarginMm: 10, GapMm: 6, CropMarks: true, FoldLine: true });
export const newCard = (Name: string = COPY.roster.defaultName, English = ''): CardRecord => ({ Id: crypto.randomUUID(), Name, English, Overrides: null, VerticalAlignmentOverride: null, CustomCenterPercent: 50, ChineseFontOverride: null, EnglishFontOverride: null });
export const newProject = (Name: string, Spec = defaultSpec()): CardProject => ({ Version: 1, Name, Spec: structuredClone(Spec), Print: defaultPrint(), Cards: [] });
export const newWorkspace = (Name: string): Workspace => ({ Name, IsCurrent: true, SelectedCardId: null, SidebarMode: "thumbnail", Grid: false, TentGuides: true, EditPreview: 0, GridPreview: 0, Search: '', Filter: 0, EnglishEditing: false, PrintPage: 0, ReplaceImport: false, SkipInvalid: false });
export function parseWorkspace(value: unknown): Workspace {
  const w = value as Workspace | null;
  if (!w || typeof w.Name !== 'string' || typeof w.Search !== 'string' ||
      ![0, 1, 2].includes(w.EditPreview) || ![0, 1].includes(w.GridPreview) || ![0, 1, 2].includes(w.Filter) ||
      (w.TentGuides !== undefined && typeof w.TentGuides !== 'boolean') ||
      (w.SidebarMode !== undefined && w.SidebarMode !== 'thumbnail' && w.SidebarMode !== 'compact')) {
    throw new UserError(COPY.storage.damagedWorkspace);
  }
  return { ...newWorkspace(w.Name), ...w };
}
export const manual = (c: CardRecord) => !!(c.Overrides || c.VerticalAlignmentOverride !== null || c.ChineseFontOverride || c.EnglishFontOverride);
export function getAlignmentLabels() {
  return [COPY.validation.center, COPY.validation.upperGolden, COPY.validation.lowerGolden, COPY.validation.custom];
}
export function range(value: number, min: number, max: number, label: string) { if (!Number.isFinite(value) || value < min || value > max) throw new UserError(COPY.validation.range(label, min, max)); }
export function text(value: string, label: string, max = 2000, empty = true) { if (typeof value !== 'string' || value.length > max || (!empty && !value.trim())) throw new UserError(COPY.validation.textLength(label, max)); }
export function validateSpec(s: CardSpec) {
  text(s.Name, COPY.validation.specName, 200, false); range(s.WidthMm, 30, 500, COPY.validation.foldedWidth); range(s.HeightMm, 20, 350, COPY.validation.foldedHeight);
  range(s.HorizontalMarginMm, 0, s.WidthMm / 2 - 2, COPY.validation.horizontalMargin);
  range(s.TopMarginMm, 0, s.HeightMm / 2 - 2, COPY.validation.topMargin); range(s.BottomMarginMm, 0, s.HeightMm / 2 - 2, COPY.validation.bottomMargin);
  range(s.MaxFontPt, 10, MAX_SPEC_FONT_PT, COPY.validation.primaryMaxSize); range(s.EnglishMaxFontPt, 10, MAX_SPEC_FONT_PT, COPY.validation.secondaryMaxSize); range(s.BilingualGapMm, 0, 100, COPY.validation.bilingualGap); range(s.CustomCenterPercent, 0, 100, COPY.validation.centerPosition);
  if (![0, 1, 2, 3].includes(s.VerticalAlignment)) throw new UserError(COPY.validation.invalidAlignment);
  for (const lang of ['Chinese', 'English'] as const) { text(s[`${lang}Font`], COPY.validation.font, 150, false); range(s[`${lang}LetterSpacingPt`], 0, 20, COPY.validation.letterSpacing); range(s[`${lang}LineHeight`], 1, 2.5, COPY.validation.lineHeight); }
}
export function validatePrint(p: PrintSpec) {
  if (!['A4', 'A3', 'A5'].includes(p.Paper)) throw new UserError(COPY.validation.invalidPaper);
  range(p.MarginMm, 0, 50, COPY.validation.paperMargin); range(p.GapMm, 0, 30, COPY.validation.cardGap);
  for (const key of ['Landscape', 'CropMarks', 'FoldLine'] as const) if (typeof p[key] !== 'boolean') throw new UserError(COPY.validation.invalidPrint);
  if (p.MultiPerPage !== undefined && typeof p.MultiPerPage !== 'boolean') throw new UserError(COPY.validation.invalidMultiPerPage);
  if (p.CropStyle !== undefined && !['corners', 'border'].includes(p.CropStyle)) throw new UserError(COPY.validation.invalidCropStyle);
  if (p.CropLengthMm !== undefined) range(p.CropLengthMm, 1, 8, COPY.validation.cropLength);
  if (p.BorderWidthPt !== undefined) range(p.BorderWidthPt, .2, 2, COPY.validation.borderWidth);
}
export function validateCard(c: CardRecord) {
  if (!c || typeof c.Id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(c.Id)) throw new UserError(COPY.validation.invalidCardId);
  text(c.Name, COPY.validation.primaryName); text(c.English, COPY.validation.secondaryName); range(c.CustomCenterPercent, 0, 100, COPY.validation.centerPosition);
  if (c.VerticalAlignmentOverride !== null && ![0, 1, 2, 3].includes(c.VerticalAlignmentOverride)) throw new UserError(COPY.validation.invalidAlignment);
  for (const f of [c.ChineseFontOverride, c.EnglishFontOverride]) if (f !== null) text(f, COPY.validation.font, 150, false);
  const o = c.Overrides; if (!o) return;
  range(o.MainSizePt, 6, 200, COPY.validation.primarySize); range(o.EnglishSizePt, 6, MAX_SPEC_FONT_PT, COPY.validation.secondarySize);
  range(o.LineHeight, 1, 2.5, COPY.validation.primaryLineHeight); range(o.EnglishLineHeight ?? o.LineHeight, 1, 2.5, COPY.validation.secondaryLineHeight);
  range(o.LetterSpacingPt, 0, 20, COPY.validation.primarySpacing); range(o.EnglishLetterSpacingPt ?? o.LetterSpacingPt, 0, 20, COPY.validation.secondarySpacing);
  range(o.OffsetXmm, -500, 500, COPY.validation.offsetX); range(o.OffsetYmm, -500, 500, COPY.validation.offsetY);
}
export function validateProject(p: CardProject) {
  if (!p || p.Version !== 1 || !p.Spec || !p.Print || !Array.isArray(p.Cards)) throw new UserError(COPY.validation.unsupportedProject);
  text(p.Name, COPY.validation.projectName, 200, false); validateSpec(p.Spec); validatePrint(p.Print);
  if (p.Cards.length > 5000) throw new UserError(COPY.validation.cardLimit);
  p.Cards.forEach(validateCard);
  if (new Set(p.Cards.map(c => c.Id.toLowerCase())).size !== p.Cards.length) throw new UserError(COPY.validation.duplicateCards);
}
// 保留原项目格式及其缺省值，旧版 .namecard 可直接导入。
export function parseSpec(value: unknown): CardSpec {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new UserError(COPY.validation.invalidSpec);
  const { VerticalMarginMm: legacyVertical, ...raw } = value as Partial<CardSpec> & { VerticalMarginMm?: number };
  const vertical = legacyVertical ?? raw.MarginMm ?? 8;
  const spec = {
    ...defaultSpec(), ...raw,
    HorizontalMarginMm: raw.HorizontalMarginMm ?? raw.MarginMm ?? 8,
    TopMarginMm: raw.TopMarginMm === undefined ? vertical : raw.TopMarginMm,
    BottomMarginMm: raw.BottomMarginMm === undefined ? vertical : raw.BottomMarginMm,
  };
  validateSpec(spec);
  return spec;
}
export function parseProject(value: unknown): CardProject {
  if (!value || typeof value !== 'object') throw new UserError(COPY.validation.invalidProject);
  const raw = value as CardProject;
  if (!raw.Spec || !raw.Print || !Array.isArray(raw.Cards)) throw new UserError(COPY.validation.incompleteProject);
  const p = { ...raw, Spec: parseSpec(raw.Spec), Print: { ...defaultPrint(), ...raw.Print }, Cards: raw.Cards.map(c => {
    if (!c) throw new UserError(COPY.validation.emptyCard);
    return Object.assign({ Overrides: null, VerticalAlignmentOverride: null, CustomCenterPercent: 50, ChineseFontOverride: null, EnglishFontOverride: null }, c);
  }) };
  validateProject(p); return p;
}

export function parseProjectFile(contents: string) {
  let value: unknown;
  try {
    value = JSON.parse(contents);
  } catch (cause) {
    throw new UserError(COPY.project.invalidFile, { cause });
  }
  return parseProject(value);
}
