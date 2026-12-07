import type { CardRecord, CardSpec } from "./model";

const overrideFields = {
  chineseFont: "ChineseFontOverride",
  englishFont: "EnglishFontOverride",
  alignment: "VerticalAlignmentOverride",
  typography: "Overrides",
} as const;
export type OverrideDimension = keyof typeof overrideFields;

function changedDimensions(initial: CardSpec, next: CardSpec) {
  const changed: OverrideDimension[] = [];
  if (initial.ChineseFont !== next.ChineseFont) changed.push("chineseFont");
  if (initial.EnglishFont !== next.EnglishFont) changed.push("englishFont");
  if (initial.VerticalAlignment !== next.VerticalAlignment ||
      (next.VerticalAlignment === 3 && initial.CustomCenterPercent !== next.CustomCenterPercent)) changed.push("alignment");
  if (initial.MaxFontPt !== next.MaxFontPt || initial.EnglishMaxFontPt !== next.EnglishMaxFontPt ||
      initial.ChineseLetterSpacingPt !== next.ChineseLetterSpacingPt || initial.EnglishLetterSpacingPt !== next.EnglishLetterSpacingPt ||
      initial.ChineseLineHeight !== next.ChineseLineHeight || initial.EnglishLineHeight !== next.EnglishLineHeight) changed.push("typography");
  return changed;
}

export function specOverrideImpact(cards: CardRecord[], initial: CardSpec, next: CardSpec) {
  const changed = changedDimensions(initial, next);
  const hits = new Set<OverrideDimension>();
  let affectedCount = 0;
  if (changed.length) {
    for (const card of cards) {
      let affected = false;
      for (const dimension of changed) {
        if (card[overrideFields[dimension]] === null) continue;
        hits.add(dimension);
        affected = true;
      }
      if (affected) affectedCount++;
    }
  }
  return { dimensions: changed.filter(dimension => hits.has(dimension)), affectedCount };
}

export function applySpecOverrides(cards: CardRecord[], clear: OverrideDimension[]) {
  if (!clear.length) return cards;
  return cards.map(card => {
    let next = card;
    for (const dimension of clear) {
      const field = overrideFields[dimension];
      if (card[field] === null) continue;
      if (next === card) next = { ...card };
      next[field] = null;
      if (dimension === "alignment") next.CustomCenterPercent = 50;
    }
    return next;
  });
}
