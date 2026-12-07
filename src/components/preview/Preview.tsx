"use client";
import { useLocale } from "@/lib/state/locale";
import { COPY } from "@/config/copy";
import { memo, useLayoutEffect, useRef } from "react";
import { CardLayout, pt } from "@/lib/layout/layout";
import { CardProject, CardSpec } from "@/lib/domain/model";
import { canvasSetup, drawCard } from "@/lib/layout/render";
import { useContentMotion, useReducedMotion } from "@/components/common/Motion";
import { createSheetScene } from "@/lib/scene/sheet-scene";
// 辅助标注独立于台卡画布，避免进入缩略图、纸张预览和导出内容。
export function MarginGuides({ spec, unfolded = false, labels = COPY.preview }: { spec: CardSpec; unfolded?: boolean; labels?: typeof COPY.preview }) {
  useLocale();
  const edges = [
    { edge: "top", margin: spec.TopMarginMm, size: { height: `${spec.TopMarginMm / spec.HeightMm * 100}%` } },
    { edge: "bottom", margin: spec.BottomMarginMm, size: { height: `${spec.BottomMarginMm / spec.HeightMm * 100}%` } },
    { edge: "left", margin: spec.HorizontalMarginMm, size: { width: `${spec.HorizontalMarginMm / spec.WidthMm * 100}%` } },
    { edge: "right", margin: spec.HorizontalMarginMm, size: { width: `${spec.HorizontalMarginMm / spec.WidthMm * 100}%` } },
  ];
  return (
    <div className="margin-guides" role="img" aria-label={labels.margins(spec.TopMarginMm, spec.BottomMarginMm, spec.HorizontalMarginMm)}>
      {Array.from({ length: unfolded ? 2 : 1 }, (_, index) => (
        <div
          key={index}
          className={`margin-guide-face ${unfolded && index === 0 ? "is-inverted" : ""}`}
          style={{ top: `${index * 50}%`, height: unfolded ? "50%" : "100%" }}
        >
          <div
            className="margin-guide-boundary"
            aria-hidden="true"
            style={{
              top: `${spec.TopMarginMm / spec.HeightMm * 100}%`,
              bottom: `${spec.BottomMarginMm / spec.HeightMm * 100}%`,
              left: `${spec.HorizontalMarginMm / spec.WidthMm * 100}%`,
              right: `${spec.HorizontalMarginMm / spec.WidthMm * 100}%`,
            }}
          />
          {edges.map(({ edge, margin, size }) => (
            <div key={edge} className={`margin-guide-band margin-guide-${edge}`} data-zero={margin === 0 || undefined} style={size}>
              <span>{labels.millimeters(margin)}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
export const Preview = memo(function Preview({
  spec,
  layout,
  unfolded = false,
  foldLine = true,
  pixels = 900,
  label = COPY.preview.liveCard,
  className = "",
  motionKey,
}: {
  spec: CardSpec;
  layout: CardLayout;
  unfolded?: boolean;
  foldLine?: boolean;
  pixels?: number;
  label?: string;
  className?: string;
  motionKey?: string;
}) {
  useLocale();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (ref.current)
      drawCard(
        canvasSetup(
          ref.current,
          pt(spec.WidthMm),
          pt(spec.HeightMm * (unfolded ? 2 : 1)),
          pixels,
        ),
        spec,
        layout,
        unfolded,
        foldLine,
      );
  }, [spec, layout, unfolded, foldLine, pixels]);
  useContentMotion(ref, motionKey);
  return (
    <canvas
      role="img"
      aria-label={label}
      ref={ref}
      className={className}
      style={{
        aspectRatio: `${spec.WidthMm}/${spec.HeightMm * (unfolded ? 2 : 1)}`,
      }}
    />
  );
});
export function SheetPreview({
  project,
  layouts,
  page, pages, onPage,
}: {
  project: CardProject;
  layouts: CardLayout[];
  page: number;
  pages: number;
  onPage: (page: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createSheetScene> | null>(null);
  const drawnPage = useRef<number | null>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const control = createSheetScene(ref.current!, loupeRef.current!); scene.current = control;
    return () => { control.dispose(); scene.current = null; drawnPage.current = null; };
  }, []);
  useLayoutEffect(() => { scene.current?.setReducedMotion(reduced); }, [reduced]);
  useLayoutEffect(() => {
    const draw = () => {
      scene.current!.update(project, layouts, page, pages);
      drawnPage.current = page;
    };
    if (drawnPage.current !== page) { draw(); return; }
    // 同一帧内多次拖动参数，只绘制最后一次；首次显示和翻页立即响应。
    const frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [project, layouts, page, pages]);
  return (
    <>
      <canvas
        ref={ref}
        role="img"
        aria-label={COPY.preview.sheetPage(page + 1)}
        className="sheet-scene-canvas"
        onPointerDown={({ nativeEvent: e }) => scene.current!.pointerDown(e.pointerId, e.button, e.offsetX, e.offsetY)}
        onPointerMove={({ nativeEvent: e }) => scene.current!.pointerMove(e.pointerId, e.offsetX, e.offsetY)}
        onPointerLeave={() => scene.current!.pointerLeave()}
        onPointerUp={({ nativeEvent: e }) => {
          const next = scene.current!.pointerUp(e.pointerId, e.offsetX, e.offsetY);
          if (next !== undefined) onPage(next);
        }}
        onPointerCancel={e => scene.current!.pointerCancel(e.pointerId)}
        onLostPointerCapture={e => scene.current?.pointerCancel(e.pointerId)}
      />
      <div className="sheet-loupe" aria-hidden="true"><canvas ref={loupeRef} /></div>
    </>
  );
}
