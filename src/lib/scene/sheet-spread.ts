export function sheetGeometry(viewWidth: number, viewHeight: number, paperWidth: number, paperHeight: number, pages: number) {
  const scale = Math.min(Math.max(1, viewWidth - 24) / paperWidth, Math.max(1, viewHeight - 24) / paperHeight);
  const width = paperWidth * scale, height = paperHeight * scale;
  return { viewWidth, viewHeight, width, height, spread: pages > 1 && (viewWidth - width) / 2 >= 88 };
}

export interface SheetRect {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}

// 绘制与命中共用 CSS 像素坐标。纸张始终等大，仅水平位置和透明度变化。
export function spreadRects(box: ReturnType<typeof sheetGeometry>, visualPage: number, pages: number): SheetRect[] {
  const middle = Math.round(visualPage);
  const { width, height } = box;
  const stride = width + 20;
  const rects: SheetRect[] = [];
  for (let page = Math.max(0, middle - 2); page <= Math.min(pages - 1, middle + 2); page++) {
    const offset = page - visualPage;
    const distance = Math.min(1, Math.abs(offset));
    const x = (box.viewWidth - width) / 2 + offset * stride;
    if (x < box.viewWidth && x + width > 0) {
      rects.push({ page, x, y: (box.viewHeight - height) / 2, width, height, opacity: 1 - .45 * distance });
    }
  }
  return rects;
}

export function hitSheet(rects: SheetRect[], x: number, y: number, viewWidth: number) {
  if (x < 0 || x >= viewWidth) return undefined;
  return rects.find(r => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
}
