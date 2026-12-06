import { UserError } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { CardSpec, defaultSpec, validateSpec } from './model';

const key = (name: string) => name.trim().toLowerCase();

export function sameSpec(a: CardSpec, b: CardSpec) {
  return (Object.keys(defaultSpec()) as (keyof CardSpec)[]).every(field => a[field] === b[field]);
}

export function nextPresetName(presets: CardSpec[], base: string = COPY.spec.newName) {
  let name = base, suffix = 2;
  while (presets.some(s => key(s.Name) === key(name))) name = COPY.spec.numberedName(base, suffix++);
  return name;
}

// 更新必须携带被选中的原名称；另存绝不根据同名隐式覆盖。
export function saveSpecPreset(presets: CardSpec[], draft: CardSpec, originalName?: string): CardSpec[] {
  const spec = structuredClone({ ...draft, Name: draft.Name.trim() });
  validateSpec(spec);
  const original = originalName === undefined ? -1 : presets.findIndex(s => key(s.Name) === key(originalName));
  if (originalName !== undefined && original < 0) throw new UserError(COPY.spec.missingOriginal);
  if (presets.some((s, i) => i !== original && key(s.Name) === key(spec.Name)))
    throw new UserError(COPY.spec.duplicatePreset);
  if (original < 0 && presets.length >= 100) throw new UserError(COPY.spec.presetLimit);
  if (original < 0) return [...presets, spec];
  return presets.map((s, i) => i === original ? spec : s);
}
