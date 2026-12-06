import { COPY } from '@/config/copy';
import type { CardProject } from '@/lib/domain/model';
import { pt, type CardLayout } from '@/lib/layout/layout';
import { drawSheetContent } from '@/lib/layout/render';
import { paperSize } from '@/lib/layout/print-layout';
import { hitSheet, sheetGeometry, spreadRects, type SheetRect } from './sheet-spread';
import { SheetTextures } from './sheet-textures';

type Motion = 'slide' | 'turn' | 'fade';
const smooth = (t: number) => t * t * (3 - 2 * t);

export function createSheetScene(canvas: HTMLCanvasElement, loupe: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(COPY.preview.noSheetCanvas);
  const context = ctx;
  const lens = loupe.getContext('2d');
  if (!lens) throw new Error(COPY.preview.noSheetCanvas);
  const lensContext = lens;
  const style = getComputedStyle(canvas);
  const paperColor = style.getPropertyValue('--paper').trim();
  const shadowColor = style.getPropertyValue('--shadow-raised').trim();
  let textures: SheetTextures | null = null;
  let center: HTMLCanvasElement | null = null, previous: HTMLCanvasElement | null = null;
  let source: { project: CardProject; layouts: CardLayout[] } | null = null;
  let paper: string, width = 0, height = 0, pages = 0, page = 0;
  let visualPage = 0, angle = 0, destination = 0, blend = 1;
  let motion: Motion | null = null, frame = 0, reduced = false;
  let refreshTimer = 0, cancelIdle: (() => void) | null = null;
  let visible: (SheetRect & { texture: HTMLCanvasElement })[] = [];
  let press: { id: number; rect: SheetRect; x: number; y: number; started: number } | null = null;
  let hover: { x: number; y: number } | null = null;
  function updateCursor() {
    canvas.style.cursor = hover && !motion && hitSheet(visible, hover.x, hover.y, canvas.clientWidth)?.page === page ? "zoom-in" : "default";
  }
  let lensFrame = 0;
  const geometry = () => sheetGeometry(canvas.clientWidth, canvas.clientHeight, width, height, pages);

  function draw(texture: HTMLCanvasElement, x: number, y: number, w: number, h: number, radians: number, alpha: number, underlay?: HTMLCanvasElement | null) {
    context.save();
    context.translate(x, y);
    context.rotate(radians);
    context.globalAlpha = alpha;
    context.shadowColor = shadowColor;
    context.shadowBlur = 12;
    context.shadowOffsetY = 4;
    // 纹理本身不透明；用同一次绘制施加透明度，避免浅色邻页被白底叠加变亮。
    context.drawImage(underlay || texture, -w / 2, -h / 2, w, h);
    if (underlay) {
      context.shadowColor = 'transparent';
      context.globalAlpha = blend;
      context.drawImage(texture, -w / 2, -h / 2, w, h);
    }
    context.restore();
  }

  function paint() {
    if (!center || !textures) return;
    const vw = canvas.clientWidth, vh = canvas.clientHeight;
    if (!vw || !vh) return;
    const dpr = Math.min(window.devicePixelRatio, 2);
    const pw = Math.round(vw * dpr), ph = Math.round(vh * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, vw, vh);

    const box = geometry(), radians = angle * Math.PI / 180;
    const spread = box.spread && !previous && angle === destination;
    const painted = visible;
    visible = [];
    if (spread) {
      for (const rect of spreadRects(box, visualPage, pages)) {
        let texture: HTMLCanvasElement | undefined;
        if (rect.page === page) texture = center;
        // 拖动期间保留已显示的邻页，不能把旧签名的纹理放回缓存。
        else if (refreshTimer) texture = painted.find(r => r.page === rect.page)?.texture;
        else if (Math.abs(rect.page - visualPage) <= 1 || textures.has(rect.page) ||
                 (motion === 'slide' && !Number.isInteger(visualPage))) texture = textures.get(rect.page);
        if (texture) visible.push({ ...rect, texture });
      }
    }
    if (spread) {
      for (const r of visible) {
        const landscape = destination === 90;
        draw(r.texture, r.x + r.width / 2, r.y + r.height / 2,
          landscape ? r.height : r.width, landscape ? r.width : r.height, radians,
          r.opacity);
      }
    } else {
      const w = Math.min(width, height), h = Math.max(width, height);
      const c = Math.abs(Math.cos(radians)), s = Math.abs(Math.sin(radians));
      const scale = Math.min(Math.max(1, vw - 24) / (w * c + h * s), Math.max(1, vh - 24) / (w * s + h * c));
      if (!motion) visible.push({ page, x: (vw - box.width) / 2, y: (vh - box.height) / 2,
        width: box.width, height: box.height, opacity: 1, texture: center });
      draw(center, vw / 2, vh / 2, w * scale, h * scale, radians, 1, previous);
    }
    updateCursor();
  }

  function drawLoupe(rect: SheetRect, x: number, y: number) {
    const dpr = window.devicePixelRatio;
    const pw = Math.round(loupe.clientWidth * dpr), ph = Math.round(loupe.clientHeight * dpr);
    if (loupe.width !== pw) loupe.width = pw;
    if (loupe.height !== ph) loupe.height = ph;
    // 主预览的横向纹理在屏幕上已转回打印方向，直接以纸面左上角为原点。
    const dx = Math.min(rect.width, Math.max(0, x - rect.x));
    const dy = Math.min(rect.height, Math.max(0, y - rect.y));
    const zoom = 3 * dpr;
    lensContext.setTransform(1, 0, 0, 1, 0, 0);
    lensContext.clearRect(0, 0, pw, ph);
    lensContext.setTransform(zoom * rect.width / pt(width), 0, 0, zoom * rect.height / pt(height),
      pw / 2 - zoom * dx, ph / 2 - zoom * dy);
    lensContext.save();
    lensContext.beginPath();
    lensContext.rect(0, 0, pt(width), pt(height));
    lensContext.clip();
    lensContext.fillStyle = paperColor;
    lensContext.fillRect(0, 0, pt(width), pt(height));
    drawSheetContent(lensContext, source!.project, source!.layouts, page);
    lensContext.restore();
  }

  function cancelPress() {
    if (!press) return;
    const { id } = press;
    press = null;
    cancelAnimationFrame(lensFrame);
    lensFrame = 0;
    loupe.removeAttribute('data-active');
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  function warm(offset: number) {
    const index = page + offset;
    if (index >= 0 && index < pages) textures!.get(index);
  }

  function cancelWarmup() {
    cancelIdle?.();
    cancelIdle = null;
    window.clearTimeout(refreshTimer);
    refreshTimer = 0;
  }

  function warmOuter() {
    if (motion || refreshTimer || !textures || pages < 2 || cancelIdle) return;
    const missing = [-2, 2].find(offset => page + offset >= 0 && page + offset < pages && !textures!.has(page + offset));
    if (missing === undefined) return;
    const run = () => {
      cancelIdle = null;
      warm(missing);
      paint();
      warmOuter();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 400 });
      cancelIdle = () => window.cancelIdleCallback(id);
    } else {
      const id = requestAnimationFrame(run);
      cancelIdle = () => cancelAnimationFrame(id);
    }
  }

  function settle() {
    cancelAnimationFrame(frame);
    motion = null;
    angle = destination;
    visualPage = page;
    previous = null;
    blend = 1;
    if (textures && !refreshTimer) { warm(-1); warm(1); }
    paint();
    warmOuter();
  }

  function animate(kind: Motion) {
    cancelAnimationFrame(frame);
    motion = kind;
    const start = performance.now(), fromPage = visualPage, fromAngle = angle;
    const duration = kind === 'turn' ? 620 : kind === 'slide' ? 260 : 200;
    blend = kind === 'slide' ? 1 : 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      if (t >= 1) { settle(); return; }
      if (kind === 'slide') visualPage = fromPage + (page - fromPage) * (1 - (1 - t) ** 3);
      else {
        angle = fromAngle + (destination - fromAngle) * smooth(t);
        blend = kind === 'turn' ? smooth(Math.max(0, (t - .45) / .55)) : smooth(t);
      }
      paint();
      frame = requestAnimationFrame(tick);
    };
    paint();
    frame = requestAnimationFrame(tick);
  }

  function snapshot() {
    if (motion === 'slide') return textures!.get(Math.round(visualPage));
    if (!center || !previous || blend === 1) return center;
    const image = document.createElement('canvas');
    image.width = center.width;
    image.height = center.height;
    const c = image.getContext('2d');
    if (!c) throw new Error(COPY.preview.noSheetCanvas);
    c.drawImage(previous, 0, 0, image.width, image.height);
    c.globalAlpha = blend;
    c.drawImage(center, 0, 0);
    return image;
  }

  const observer = new ResizeObserver(() => {
    cancelPress();
    if (motion === 'slide' && !geometry().spread) {
      previous = snapshot();
      animate('fade');
    } else paint();
  });
  observer.observe(canvas);

  return {
    update(project: CardProject, layouts: CardLayout[], next: number, pageCount: number) {
      const first = !textures;
      const nextAngle = project.Print.Landscape ? 90 : 0;
      const turning = !first && nextAngle !== destination;
      const newPaper = !first && paper !== project.Print.Paper;
      const paging = next !== page;
      // 在替换签名前保留正在交接的纸面，快速反转从屏幕上已有的角度和内容继续。
      const old = !first && (turning || newPaper || (paging && !geometry().spread)) ? snapshot() : null;
      let changed = false;
      if (textures) changed = textures.update(project, layouts);
      else textures = new SheetTextures(project, layouts);
      if (!first && !changed && !paging) return;
      cancelPress();
      cancelWarmup();
      [width, height] = paperSize(project.Print);
      paper = project.Print.Paper;
      page = next;
      pages = pageCount;
      destination = nextAngle;
      const adjusting = changed && !newPaper && !turning && source?.project.Spec === project.Spec && source.layouts === layouts;
      source = { project, layouts };
      if (paging && adjusting) visible = [];
      // 旧签名已从 LRU 移除，可以复用中心位图，拖动时避免逐帧分配整页内存。
      center = textures.get(page, adjusting && center ? center : undefined);
      if (adjusting) {
        refreshTimer = window.setTimeout(() => {
          refreshTimer = 0;
          warm(-1); warm(1);
          paint();
          warmOuter();
        }, 120);
      }

      if (reduced || first) settle();
      else if (turning || newPaper) {
        previous = old;
        visualPage = page;
        animate(turning ? 'turn' : 'fade');
      } else if (motion === 'turn') {
        paint();
      } else if (paging && !changed) {
        if (geometry().spread) {
          previous = null;
          animate('slide');
        } else {
          previous = old;
          animate('fade');
        }
      } else settle();
    },
    pointerDown(id: number, button: number, x: number, y: number) {
      if (button !== 0 || press) return;
      const rect = hitSheet(visible, x, y, canvas.clientWidth);
      if (!rect || (rect.page === page && motion)) return;
      press = { id, rect, x, y, started: performance.now() };
      canvas.setPointerCapture(id);
      if (rect.page === page) {
        drawLoupe(rect, x, y);
        loupe.setAttribute('data-active', '');
      }
    },
    pointerLeave() { hover = null; updateCursor(); },
    pointerMove(id: number, x: number, y: number) {
      hover = { x, y };
      updateCursor();
      if (!press || press.id !== id) return;
      if (press.rect.page !== page) {
        if (Math.hypot(x - press.x, y - press.y) > 6) cancelPress();
        return;
      }
      press.x = x;
      press.y = y;
      if (!lensFrame) lensFrame = requestAnimationFrame(() => {
        lensFrame = 0;
        drawLoupe(press!.rect, press!.x, press!.y);
      });
    },
    pointerUp(id: number, x: number, y: number) {
      if (!press || press.id !== id) return;
      const target = press.rect.page;
      const tapped = target !== page && Math.hypot(x - press.x, y - press.y) <= 6 &&
        performance.now() - press.started <= 450 && hitSheet(visible, x, y, canvas.clientWidth)?.page === target;
      cancelPress();
      if (tapped) return target;
    },
    pointerCancel(id: number) { if (id === press?.id) cancelPress(); },
    setReducedMotion(value: boolean) { reduced = value; if (reduced) settle(); },
    dispose() {
      cancelPress();
      cancelAnimationFrame(frame);
      cancelWarmup();
      observer.disconnect();
      motion = null;
      center = previous = null;
      textures = null;
      source = null;
      visible = [];
    },
  };
}
