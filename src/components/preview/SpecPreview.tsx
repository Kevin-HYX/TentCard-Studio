"use client";
import { userMessage } from "@/lib/user-error";
import { useLocale } from "@/lib/state/locale";
import { COPY } from "@/config/copy";
import { useMemo } from "react";
import { CardRecord, CardSpec, newCard } from "@/lib/domain/model";
import { alignmentRatio, calculate, Measure, pt, TextLine, width } from "@/lib/layout/layout";
import { fontIdentity, fontLabel } from "@/lib/font/font-options";
import { MarginGuides, Preview } from "./Preview";
import { Textarea } from "@/components/common/Controls";
import { useFontLibrary } from "@/components/font/FontLibrary";
import { MotionCollapse } from "@/components/common/Motion";

export type SpecGuide = "size" | "horizontal" | "top" | "bottom" | "main" | "secondary" | "gap" | "center";
function bounds(lines: TextLine[], measure: Measure) {
  if (!lines.length) return null;
  const boxes = lines.map(line => {
    const font = { family: line.font, bold: line.bold, size: line.size }, m = measure("国Hg", font);
    return { left: line.x, right: line.x + width(line.text, font, line.spacing, measure), top: line.baseline - m.ascent, bottom: line.baseline + m.descent };
  });
  return { left: Math.min(...boxes.map(b => b.left)), right: Math.max(...boxes.map(b => b.right)), top: Math.min(...boxes.map(b => b.top)), bottom: Math.max(...boxes.map(b => b.bottom)) };
}

export function SpecPreview({ spec, previewText, setPreviewText, measure, guide, onTextFocus }: {
  spec: CardSpec; previewText: Pick<CardRecord, "Name" | "English">;
  setPreviewText: (value: Partial<Pick<CardRecord, "Name" | "English">>) => void;
  measure: Measure | null; guide: SpecGuide;
  onTextFocus: (target: "main" | "secondary") => void;
}) {
  const locale = useLocale();
  const library = useFontLibrary();
  // 规格预览只借用名称内容，排除单张覆盖，确保每一项编辑都能反映到预览。
  const card = useMemo(() => newCard(previewText.Name, previewText.English), [previewText.Name, previewText.English]);
  const result = useMemo(() => {
    if (!measure) return { error: COPY.preview.preparing };
    try {
      const layout = calculate(card, { ...spec, Name: spec.Name.trim() || COPY.preview.specPreview }, measure);
      return { layout, main: bounds(layout.lines.filter(line => line.bold), measure), secondary: bounds(layout.lines.filter(line => !line.bold), measure) };
    } catch (e) { return { error: userMessage(e) }; }
  }, [card, spec, measure, locale]);
  const missing = library.loaded ? [spec.ChineseFont, ...(card.English ? [spec.EnglishFont] : [])].filter(font => !library.families.some(f => fontIdentity(f) === fontIdentity(font))) : [];
  const w = pt(spec.WidthMm), h = pt(spec.HeightMm), mx = pt(spec.HorizontalMarginMm), mt = pt(spec.TopMarginMm), mb = pt(spec.BottomMarginMm);
  const center = h * alignmentRatio(spec.VerticalAlignment, spec.CustomCenterPercent);
  const main = result.main, secondary = result.secondary;
  const guides = (
    <g>
      <g className={`spec-guide-margin${guide === "horizontal" ? " is-active" : ""}`}>
        <rect x={0} y={0} width={mx} height={h} /><rect x={w - mx} y={0} width={mx} height={h} />
      </g>
      <g className={`spec-guide-margin${guide === "top" ? " is-active" : ""}`}><rect x={0} y={0} width={w} height={mt} /></g>
      <g className={`spec-guide-margin${guide === "bottom" ? " is-active" : ""}`}><rect x={0} y={h - mb} width={w} height={mb} /></g>
      <line className={`spec-center-line${guide === "center" ? " is-active" : ""}`} x1={0} y1={center} x2={w} y2={center} />
      {([main, secondary] as const).map((box, i) => box && <rect key={i}
        className={`spec-text-box ${i ? "is-secondary" : "is-main"}${guide === (i ? "secondary" : "main") ? " is-active" : ""}`}
        x={box.left} y={box.top} width={Math.max(1, box.right - box.left)} height={box.bottom - box.top} />)}
      {main && secondary && <g className={`spec-gap-guide${guide === "gap" ? " is-active" : ""}`}>
        <line x1={w / 2} y1={main.bottom} x2={w / 2} y2={secondary.top} />
        <line x1={w / 2 - 8} y1={main.bottom} x2={w / 2 + 8} y2={main.bottom} />
        <line x1={w / 2 - 8} y1={secondary.top} x2={w / 2 + 8} y2={secondary.top} />
      </g>}
    </g>
  );
  return (
    <aside id="spec-preview-panel" className="spec-preview-panel" aria-label={COPY.preview.liveSpec}>
      <div className="spec-section-heading"><h3>{COPY.preview.specPreview}</h3></div>
      <div className="spec-preview-texts">
        <label>{COPY.roster.primaryNameInput}<Textarea aria-label={COPY.preview.previewPrimary} rows={2} maxLength={2000} value={previewText.Name} onFocus={() => onTextFocus("main")} onChange={e => setPreviewText({ Name: e.target.value })} /></label>
        <label>{COPY.roster.secondaryNameInput}<Textarea aria-label={COPY.preview.previewSecondary} rows={2} maxLength={2000} value={previewText.English} onFocus={() => onTextFocus("secondary")} onChange={e => setPreviewText({ English: e.target.value })} /></label>
      </div>
      <div className="spec-preview-stage">
        <div className="spec-preview-fit">
        {result.layout ? <div className={`spec-preview-paper${guide === "size" ? " is-active" : ""}`} style={{ width: `min(100cqw, calc(100cqh * ${spec.WidthMm / spec.HeightMm}))`, aspectRatio: `${spec.WidthMm}/${spec.HeightMm}` }}>
          <Preview spec={spec} layout={result.layout} label={COPY.preview.fullSpec} />
          <svg className="spec-preview-guides" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            {guides}
          </svg>
          <div className="spec-margin-guides" data-active={guide}><MarginGuides spec={spec} /></div>
          {main && secondary && <span className={`spec-gap-label${guide === "gap" ? " is-active" : ""}`} style={{ top: `${(main.bottom + secondary.top) / 2 / h * 100}%` }}>{COPY.preview.millimeters(spec.BilingualGapMm)}</span>}
          <span className="spec-width-label">{COPY.preview.millimeters(spec.WidthMm)}</span>
          <span className="spec-height-label">{COPY.preview.millimeters(spec.HeightMm)}</span>
        </div> : <p className="warning" role="status">{result.error}</p>}
        </div>
      </div>
      <MotionCollapse open={!!result.layout?.issues.length}>{!!result.layout?.issues.length && <p className="warning" role="alert">{result.layout.issues.join(COPY.app.issueSeparator)}</p>}</MotionCollapse>
      <MotionCollapse open={!!missing.length}>{!!missing.length && <p className="warning" role="alert">{COPY.preview.missingFonts(missing.map(family => fontLabel(family, locale)).join(COPY.app.listSeparator))}</p>}</MotionCollapse>
    </aside>
  );
}
