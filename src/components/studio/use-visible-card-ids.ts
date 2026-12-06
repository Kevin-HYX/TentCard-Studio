"use client";
import { useEffect, useState, type RefObject } from "react";
import type { CardRecord } from "@/lib/domain/model";

export function useVisibleCardIds(container: RefObject<HTMLDivElement | null>, rows: { card: CardRecord }[], enabled: boolean) {
  const [visible, setVisible] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    const root = container.current;
    if (!enabled || !root) return;
    const ids = new Set<string>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.cardId!;
        if (entry.isIntersecting) ids.add(id);
        else ids.delete(id);
      }
      setVisible(new Set(ids));
    }, { root });
    for (const row of root.querySelectorAll("[data-card-id]")) observer.observe(row);
    return () => observer.disconnect();
  }, [container, rows, enabled]);
  return visible;
}
