import { manual, type CardRecord } from "@/lib/domain/model";
import type { CardLayout } from "@/lib/layout/layout";
import { COPY } from "@/config/copy";

export function pageArrow(event: KeyboardEvent, withinDialog = false) {
  if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || event.defaultPrevented ||
      event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return 0;
  const target = event.target;
  if (target instanceof Element && (target.closest(
    "input,textarea,select,[contenteditable],[role=combobox],[role=listbox],[role=slider],[role=radiogroup],[data-slot=toggle-group],[data-slot=popover-content],.tent-viewport,.card-scene-viewport",
  ) || (!withinDialog && target.closest("[role=dialog]")))) return 0;
  return event.key === "ArrowLeft" ? -1 : 1;
}

const flashes = new WeakMap<HTMLElement, Animation>();
// 只滚动全部预览容器，避免浏览器同时移动名单或整个页面。
export function revealCard(container: HTMLElement | null, cardId: string, source: "sidebar" | "cross-page" | "navigation" = "navigation") {
 if (!container || container.isConnected === false) return false;
 const tile = container.querySelector(`[data-card-id="${cardId}"]`);
 // 异步模块载入期间可能已切换选择，此时不再定位旧台卡。
 if (!tile || !tile.classList.contains('is-selected')) return false;
 const viewport = container.getBoundingClientRect();
 const bounds = tile.getBoundingClientRect();
 const inset = 8;
 const delta = (start: number, end: number, origin: number, size: number) => {
  if (end - start > size - inset * 2 || start < origin + inset) return start - origin - inset;
  return end > origin + size - inset ? end - origin - size + inset : 0;
 };
 const dy = delta(bounds.top, bounds.bottom, viewport.top + container.clientTop, container.clientHeight);
 const dx = delta(bounds.left, bounds.right, viewport.left + container.clientLeft, container.clientWidth);
 const clamp = (value: number, max: number) => Math.max(0, Math.min(value, Math.max(0, max)));
 const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
 container.scrollTo({
  top: clamp(container.scrollTop + dy, container.scrollHeight - container.clientHeight),
  left: clamp(container.scrollLeft + dx, container.scrollWidth - container.clientWidth),
  behavior: reduced || (!dx && !dy) ? 'instant' : 'smooth'
 });
 flashes.get(container)?.cancel();
 const left = viewport.left + container.clientLeft, top = viewport.top + container.clientTop;
 const outside = bounds.left < left || bounds.right > left + container.clientWidth ||
   bounds.top < top || bounds.bottom > top + container.clientHeight;
 if (!reduced && (source === "cross-page" || (source === "sidebar" && outside))) flashes.set(container, tile.animate([
  {boxShadow:'0 0 0 6px var(--selection-pulse)'},
  {boxShadow:'0 0 0 0 transparent'}
 ], {duration:1400, easing:'ease-out'}));
 return true;
}

export function firstPreviewHint(mode: "grid" | "3d", session: Pick<Storage, "getItem" | "setItem">) {
  const key = `namecard.hint.${mode}`;
  if (session.getItem(key)) return null;
  session.setItem(key, "1");
  return mode === "grid" ? { view: mode, key: "gridHint" } as const : { view: mode, key: "gestureHint" } as const;
}

export type PreviewHint = NonNullable<ReturnType<typeof firstPreviewHint>>;
export function previewHintText(hint: PreviewHint, view: PreviewHint["view"] | null) {
  if (hint.view !== view) return null;
  return hint.key === "gridHint" ? COPY.studio[hint.key] : COPY.preview[hint.key];
}

export function filterStudioCards(cards: CardRecord[], search: string, filter: number, layouts: CardLayout[]) {
  const query = search.toLowerCase();
  const count = filter === 1 ? layouts.length : cards.length;
  const matches: { card: CardRecord; index: number }[] = [];
  for (let index = 0; index < count; index++) {
    const card = cards[index];
    if ((filter === 1 && layouts[index].fits) || (filter === 2 && !manual(card))) continue;
    if (!query || `${card.Name} ${card.English}`.toLowerCase().includes(query)) matches.push({ card, index });
  }
  return matches;
}
