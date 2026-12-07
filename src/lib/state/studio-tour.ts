import type { CopyCatalog } from "@/config/copy";

export const TOUR_STORAGE_KEY = "tentcard-studio:tour-state";
export type TourStep = keyof CopyCatalog["tour"];
export function startTour(saved: string | null, cards: number, replay = false): TourStep | null {
  if (replay) return "1a";
  if (saved === "done") return null;
  if (saved === "stage1-done") return cards ? "3a" : null;
  return "1a";
}

export function observeTour(step: TourStep, dialog: string | undefined, grid: boolean, preview: number, cards: number, menu: boolean): TourStep {
  if (!cards && !dialog && ["3a","3b","3c","3d","4a","5a"].includes(step)) return "2c";
  switch (step) {
    case "1a": return dialog === "spec" ? "1b" : step;
    case "1b": case "1c": return dialog === "spec" ? step : "2a";
    case "2a": return dialog === "roster" || dialog === "import" ? "2b" : step;
    case "2b": return dialog === "roster" || dialog === "import" ? step : cards ? "3a" : "2c";
    case "2c": return cards ? "3a" : step;
    case "3a": return grid ? "3b" : step;
    case "3b": return grid ? step : "3c";
    case "3c": return preview === 2 && !grid ? "3d" : step;
    case "3d": return preview === 2 && !grid ? step : "4a";
    case "5a": return dialog === "print" ? "5b" : step;
    case "5b": return dialog === "print" ? step : "6a";
    case "6a": return menu ? "6b" : step;
    case "6b": return menu ? step : "final";
    default: return step;
  }
}

export function leaveTour(step: TourStep, later: boolean): { next: TourStep | null; memory?: "stage1-done" | "done" } {
  if (step === "2c" && later) return {next:null, memory:"stage1-done"};
  if (step === "final") return {next:null, memory:"done"};
  return {next:"final"};
}

export const tourAnchors: Record<TourStep,string> = {
  "1a": "[data-tour=spec], .empty-spec-bar button",
  "1b": ".studio-modal-header, .spec-preset-section, [aria-labelledby=spec-dimensions-heading]",
  "1c": ".studio-modal-header, [aria-labelledby=spec-Chinese-heading], [aria-labelledby=spec-English-heading]",
  "2a": "[data-tour=import], [data-tour=roster]",
  "2b": ".studio-modal-header, .roster-table, .roster-empty, .import-columns",
  "2c": "",
  "3a": "[data-tour=grid]",
  "3b": "[data-tour=edit], .grid-filters, .grid-scroll",
  "3c": "[data-tour=tent]",
  "3d": ".single-card-scene",
  "4a": ".properties",
  "5a": "[data-tour=print]",
  "5b": ".studio-modal-header, .export-preview, .export-settings",
  "6a": "[data-tour=projects]",
  "6b": ".project-menu[data-state=open], [data-tour=backup]",
  "final": ".topbar .about-trigger",
};
