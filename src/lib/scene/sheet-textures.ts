import type { CardProject } from '@/lib/domain/model';
import type { CardLayout } from '@/lib/layout/layout';
import { cropStyle } from '@/lib/layout/print-layout';
import { drawSheet } from '@/lib/layout/render';

function signature(project: CardProject) {
  const p = project.Print, marks = cropStyle(p);
  return JSON.stringify([project.Spec, project.Cards.length, p.Paper, p.Landscape, p.MarginMm, p.GapMm,
    p.MultiPerPage !== false, p.FoldLine, marks, marks === 'corners' && (p.CropLengthMm ?? 2),
    marks === 'border' && (p.BorderWidthPt ?? .4)]);
}

// 缓存统一存储纵向纹理，纸面方向由场景负责，导出仍使用原始矢量坐标。
function rasterize(project: CardProject, layouts: CardLayout[], page: number, canvas = document.createElement('canvas')) {
  drawSheet(canvas, project, layouts, page, 1500, 'portrait-texture');
  return canvas;
}

export class SheetTextures {
  private pages = new Map<number, HTMLCanvasElement>();
  private key: string;

  constructor(private project: CardProject, private layouts: CardLayout[], private render = rasterize) {
    this.key = signature(project);
  }

  update(project: CardProject, layouts: CardLayout[]) {
    const key = signature(project);
    if (this.key === key && this.layouts === layouts) return false;
    this.pages.clear();
    this.project = project;
    this.layouts = layouts;
    this.key = key;
    return true;
  }

  has(page: number) { return this.pages.has(page); }

  get(page: number, reuse?: HTMLCanvasElement) {
    const existing = this.pages.get(page);
    const texture = existing ?? this.render(this.project, this.layouts, page, reuse);
    if (existing) this.pages.delete(page);
    this.pages.set(page, texture);
    if (this.pages.size > 8) this.pages.delete(this.pages.keys().next().value!);
    return texture;
  }
}
