import type { Locale } from "@/config/copy";

export const sliceIds = ["topbar-entries", "spec-margins-batch", "roster-list-slice", "inspector-newline-slice", "stage-grid-3d-slice", "print-marks-scale-slice"] as const;
export type SliceId = typeof sliceIds[number];
export type GuideBlock =
  | { type: "heading" | "paragraph" | "quote"; text: string }
  | { type: "list"; ordered: boolean; items: GuideBlock[][] }
  | { type: "table"; rows: string[][] }
  | { type: "image"; alt: string; src: string }
  | { type: "ui-slice"; id: SliceId };
export type GuideChapter = { title: string; blocks: GuideBlock[] };
export type Guides = Record<Locale, GuideChapter[]>;

export function inlineParts(text: string): (string | { bold: string } | { code: string })[] {
  return text.split(/(\*\*.+?\*\*|\x60[^\x60]+\x60)/g).filter(Boolean).map(part =>
    part.startsWith("**") ? { bold: part.slice(2, -2) } : part.startsWith("\x60") ? { code: part.slice(1, -1) } : part);
}

const listMarker = /^(-|\d+\.) (.*)$/;
function parseBlocks(lines: string[]): GuideBlock[] {
  const blocks: GuideBlock[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i++].trimEnd();
    if (!line || line === "---") continue;
    if (line.startsWith("### ")) blocks.push({ type: "heading", text: line.slice(4) });
    else if (line.startsWith("<!--")) {
      const id = /^<!-- ui-slice: ([\w-]+)/.exec(line)?.[1];
      while (!lines[i - 1].includes("-->")) {
        if (i === lines.length) throw new Error("Unclosed guide comment");
        i++;
      }
      if (id) {
        const slice = sliceIds.find(key => key === id);
        if (!slice) throw new Error("Unknown guide slice: " + id);
        blocks.push({ type: "ui-slice", id: slice });
      }
    } else if (listMarker.test(line)) {
      const ordered = !line.startsWith("-");
      const items: GuideBlock[][] = [];
      i--;
      while (i < lines.length && listMarker.test(lines[i]) && ordered === !lines[i].startsWith("-")) {
        const item = [lines[i++].replace(listMarker, "$2")];
        while (i < lines.length && /^ +\S/.test(lines[i])) item.push(lines[i++].trimStart());
        items.push(parseBlocks(item));
      }
      blocks.push({ type: "list", ordered, items });
    } else if (line.startsWith("|")) {
      const rows = [line];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
      blocks.push({ type: "table", rows: rows.filter(row => !/^[|\s:-]+$/.test(row)).map(row => row.trim().slice(1,-1).split("|").map(cell => cell.trim())) });
    } else if (line.startsWith("> ")) {
      blocks.push({ type: "quote", text: line.slice(2) });
    } else {
      const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(line);
      if (image) blocks.push({ type: "image", alt: image[1], src: image[2].replace(/^\.\.\/public\//, "/") });
      else blocks.push({ type: "paragraph", text: line });
    }
  }
  return blocks;
}

export function parseGuide(markdown: string): GuideChapter[] {
  return markdown.replace(/\r\n/g, "\n").split(/^## /m).slice(1).map(section => {
    const [title, ...lines] = section.split("\n");
    return { title, blocks: parseBlocks(lines) };
  });
}
