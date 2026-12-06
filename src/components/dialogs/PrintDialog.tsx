"use client";
import { pageArrow } from "@/lib/state/studio-navigation";
import { userMessage } from "@/lib/user-error";
import { useLocale } from "@/lib/state/locale";
import { COPY } from "@/config/copy";
import { useEffect, useMemo, useRef } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Download, File, RectangleHorizontal, RectangleVertical } from 'lucide-react';
import { CardProject, PrintSpec } from '@/lib/domain/model';
import { CardLayout } from '@/lib/layout/layout';
import { cropStyle, normalizePrint, paperOptions, paperSize, plan } from '@/lib/layout/print-layout';
import { Button, Checkbox, Modal, SelectField } from '@/components/common/Controls';
import { MotionCollapse, MotionContent, MotionPresence, useContentMotion, useMotionPresent } from '@/components/common/Motion';
import { SheetPreview } from '@/components/preview/Preview';
import { Slider } from '@/components/ui/slider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

function Range({ label, value, min, max, unit = COPY.print.millimeters, disabled, change }: {
  label: string; value: number; min: number; max: number; unit?: string; disabled: boolean; change: (value: number) => void;
}) {
  return <div className="export-range">
    <div className="export-range-label"><span>{label}</span><output>{value} <small>{unit}</small></output></div>
    <Slider aria-label={label} min={min} max={Math.max(min, max)} step={.1} value={[value]} disabled={disabled || max <= min} onValueChange={([v]) => change(v)} />
    <div className="export-range-bounds"><span>{COPY.print.measurement(min, unit)}</span><span>{COPY.print.upperBound(Math.max(min, max), unit)}</span></div>
  </div>;
}

export function PrintDialog({ project, layouts, update, notify, initialPage, onPage, exportPdf, busy, close, externalError, fontError, retryFonts, progress }: {
  project: CardProject; layouts: CardLayout[]; update: (p: Partial<PrintSpec>) => void; notify: (message: string) => void; initialPage: number; onPage: (n: number) => void;
  exportPdf: () => void; busy: boolean; close: () => void; externalError: string; fontError: string; retryFonts: () => void; progress: string;
}) {
  const locale = useLocale();
  const present = useMotionPresent();
  const previewRef = useRef<HTMLDivElement>(null);
  const p = useMemo(() => normalizePrint(project.Spec, project.Print), [project.Spec, project.Print]);
  const synced = JSON.stringify(p) === JSON.stringify(project.Print);
  // 先同步自动调整结果再允许下载，确保预览与导出读取同一组参数。
  useEffect(() => {
    if (present && !synced && !busy) {
      update(p);
      notify(COPY.print.normalized);
    }
  }, [present, synced, busy, p, update, notify]);
  const previewProject = useMemo(() => ({ ...project, Print: p }), [project, p]);
  const style = cropStyle(p);
  const [w, h] = paperSize(p);
  const options = paperOptions(project.Spec, p);
  const { fits, directions } = options.find(option => option.Paper === p.Paper)!;
  const limits = directions[p.Landscape ? 1 : 0];
  const suggestion = options.find(option => option.fits);
  const marksOnly = !fits && directions.some(direction => direction.singleMax >= 0);
  const sheetSize = COPY.print.paperDimensions(w, h);
  const cardSize = COPY.print.paperDimensions(project.Spec.WidthMm, project.Spec.HeightMm * 2);
  const blockedDirection = directions.findIndex(direction => !direction.fits);
  let directionHint = '';
  if (fits && blockedDirection >= 0) {
    const landscape = blockedDirection === 1;
    const direction = landscape ? COPY.print.landscape : COPY.print.portrait;
    const [width, height] = paperSize({ ...p, Landscape: landscape });
    const size = COPY.print.paperDimensions(width, height);
    directionHint = directions[blockedDirection].singleMax < 0
      ? COPY.print.directionTooSmall(direction, size, cardSize)
      : COPY.print.directionMarks(direction, size);
  }
  let sheet: ReturnType<typeof plan> | undefined, error = '';
  try { sheet = plan(previewProject); if (!project.Cards.length) error = COPY.print.noCards; }
  catch (e) { error = userMessage(e); }
  const pages = sheet?.pages ?? 0, page = Math.min(initialPage, Math.max(0, pages - 1));
  useEffect(() => {
    if (present && pages > 0 && initialPage !== page) onPage(page);
  }, [present, pages, initialPage, page, onPage]);
  const issues = useMemo(() => layouts.flatMap((l, i) =>
    l.issues.map(issue => COPY.print.cardIssue(i + 1, project.Cards[i].Name, issue))), [layouts, project.Cards, locale]);
  const failure = error || fontError || externalError || (issues.length ? COPY.print.correctIssues(issues.slice(0, 5).join(COPY.app.issueSeparator)) : '');
  useContentMotion(previewRef, error ? 'error' : layouts.length !== project.Cards.length ? 'loading' : 'preview');
  const change = (patch: Partial<PrintSpec>) => {
    const next = { ...p, ...patch }, adjusted = normalizePrint(project.Spec, next);
    if (JSON.stringify(next) !== JSON.stringify(adjusted)) notify(COPY.print.adjusted);
    update(adjusted);
    if (patch.Paper || patch.Landscape !== undefined || patch.MultiPerPage !== undefined) onPage(0);
  };
  return <Modal title={COPY.print.title} width={1080} className="export-dialog" busy={busy} close={close}
    onKeyDown={event => {
      const step = pageArrow(event.nativeEvent, true);
      if (event.defaultPrevented || !step || pages <= 1 || error) return;
      event.preventDefault();
      const next = page + step;
      if (next >= 0 && next < pages) onPage(next);
    }}
    headerActions={<div className="export-print-warning"><AlertCircle size={18} aria-hidden="true" /><span>{COPY.print.actualSize}</span></div>}
    footer={<div className="export-footer">
      <MotionContent motionKey={pages} className="export-summary-motion"><div className="export-summary" aria-live="polite"><File size={16} aria-hidden="true" />{progress || (sheet && !error ? COPY.print.summary(project.Cards.length, sheet.perPage, pages) : COPY.print.adjustBeforeExport)}</div></MotionContent>
      <div className="export-actions"><Button onClick={close}>{COPY.app.close}</Button><Button primary disabled={busy || !!failure || !synced || layouts.length !== project.Cards.length} onClick={exportPdf}><Download size={16} />{COPY.print.download}</Button></div>
    </div>}>
    <div className="export-layout">
      <section className="export-preview" aria-label={COPY.print.paperPreview}>
        {fits && <div className="export-paper-info"><span>{COPY.print.paperOrientation(p.Paper, p.Landscape ? COPY.print.landscape : COPY.print.portrait)}</span><span>{sheetSize}</span></div>}
        <div className="export-canvas-area" ref={previewRef}>
          {!fits ? <div className="export-preview-error" role="alert">
            <AlertCircle size={30} aria-hidden="true" />
            <strong>{COPY.print.noFitTitle(p.Paper)}</strong>
            <dl className="export-size-comparison">
              <div><dt>{COPY.print.unfoldedSize}</dt><dd>{cardSize}</dd></div>
              <div><dt>{COPY.print.sheetSize}</dt><dd>{sheetSize}</dd></div>
            </dl>
            <p>{COPY.print.keepSize}</p>
            {marksOnly && <><p>{COPY.print.marksOnly}</p><Button onClick={() => change({ CropMarks: false })}>{COPY.print.disableMarks}</Button></>}
            {suggestion && <Button onClick={() => change({ Paper: suggestion.Paper })}>{COPY.print.changePaper(suggestion.Paper)}</Button>}
            {!suggestion && !marksOnly && <p>{COPY.print.smallerCard}</p>}
          </div> : error ? <div className="export-preview-error" role="alert"><AlertCircle size={30} /><strong>{COPY.print.previewUnavailable}</strong><p>{error}</p></div> : layouts.length !== project.Cards.length ? null : <SheetPreview project={previewProject} layouts={layouts} page={page} pages={pages} onPage={next => { if (present && !busy) onPage(next); }} />}
        </div>
        <MotionPresence fade>{pages > 0 && !error && <nav className="export-pagination" aria-label={COPY.print.pagination}>
          {pages > 1 && <Button variant="ghost" size="icon" aria-label={COPY.app.previousPage} disabled={page === 0} onClick={() => onPage(page - 1)}><ChevronLeft size={18} /></Button>}
          <span aria-live="polite">{COPY.print.pageOf(page + 1, pages)}</span>
          {pages > 1 && <Button variant="ghost" size="icon" aria-label={COPY.app.nextPage} disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={18} /></Button>}
        </nav>}</MotionPresence>
      </section>
      <aside className="export-settings" aria-label={COPY.print.settings}>
        <section className="export-section"><h3>{COPY.print.paper}</h3>
          <SelectField aria-label={COPY.print.paper} value={p.Paper} onValueChange={Paper => change({ Paper: Paper as PrintSpec['Paper'] })}>{options.map(option => <option key={option.Paper} value={option.Paper}>{option.fits ? option.Paper : COPY.print.paperUnavailable(option.Paper)}</option>)}</SelectField>
          <ToggleGroup type="single" className="studio-segments export-toggle" aria-label={COPY.print.direction} value={p.Landscape ? 'landscape' : 'portrait'} disabled={busy} onValueChange={v => { if (v) change({ Landscape: v === 'landscape' }); }}>
            <ToggleGroupItem value="portrait" disabled={!directions[0].fits} aria-describedby={directionHint && !directions[0].fits ? 'export-direction-reason' : undefined}><RectangleVertical size={17} />{COPY.print.portrait}</ToggleGroupItem>
            <ToggleGroupItem value="landscape" disabled={!directions[1].fits} aria-describedby={directionHint && !directions[1].fits ? 'export-direction-reason' : undefined}><RectangleHorizontal size={17} />{COPY.print.landscape}</ToggleGroupItem>
          </ToggleGroup>
          <MotionCollapse open={!!directionHint}>{directionHint && <p id="export-direction-reason" className="export-help">{directionHint}</p>}</MotionCollapse>
          <MotionCollapse open={limits.fits}>{limits.fits && <Range label={COPY.print.margin} value={p.MarginMm} min={limits.minMargin} max={limits.maxMargin} disabled={busy} change={MarginMm => change({ MarginMm })} />}</MotionCollapse>
        </section>
        <section className="export-section">
          {(fits || marksOnly) && <><h3>{COPY.print.cropMarks}</h3>
          <ToggleGroup type="single" className="studio-segments export-toggle" aria-label={COPY.print.cropStyle} value={style} disabled={busy} onValueChange={v => { if (v) change({ CropMarks: v !== 'none', ...(v !== 'none' ? { CropStyle: v as 'corners' | 'border' } : {}) }); }}>
            <ToggleGroupItem value="none">{COPY.print.noMarks}</ToggleGroupItem><ToggleGroupItem value="corners">{COPY.print.corners}</ToggleGroupItem><ToggleGroupItem value="border">{COPY.print.border}</ToggleGroupItem>
          </ToggleGroup>
          <MotionCollapse open={style !== 'none'}>{style === 'corners' ? <Range label={COPY.print.cropLength} value={p.CropLengthMm ?? 2} min={1} max={8} disabled={busy} change={CropLengthMm => change({ CropLengthMm })} /> : style === 'border' && <Range label={COPY.print.borderWidth} value={p.BorderWidthPt ?? .4} min={.2} max={2} unit={COPY.print.points} disabled={busy} change={BorderWidthPt => change({ BorderWidthPt })} />}</MotionCollapse>
          </>}
          <label className="export-fold"><Checkbox checked={p.FoldLine} onCheckedChange={v => change({ FoldLine: v === true })} />{COPY.print.foldLine}</label>
        </section>
        <MotionCollapse open={limits.canMulti}>{limits.canMulti && <section className="export-section"><h3>{COPY.print.arrangement}</h3>
          <ToggleGroup type="single" className="studio-segments export-toggle" aria-label={COPY.print.perPage} value={p.MultiPerPage === false ? 'single' : 'multi'} disabled={busy} onValueChange={v => { if (v) change({ MultiPerPage: v === 'multi' }); }}>
            <ToggleGroupItem value="single">{COPY.print.onePerPage}</ToggleGroupItem><ToggleGroupItem value="multi">{COPY.print.multiPerPage}</ToggleGroupItem>
          </ToggleGroup>
          <MotionCollapse open={p.MultiPerPage !== false}>{p.MultiPerPage !== false && <Range label={COPY.print.gap} value={p.GapMm} min={limits.minGap} max={limits.maxGap} disabled={busy} change={GapMm => change({ GapMm })} />}</MotionCollapse>
        </section>}</MotionCollapse>
        <MotionCollapse open={!!failure && !error}>{failure && !error && <div className="export-failure" role="alert"><div><AlertCircle size={18} aria-hidden="true" /><span>{failure}</span></div>{fontError && <Button icon="reload" onClick={retryFonts}>{COPY.font.retryLocal}</Button>}</div>}</MotionCollapse>
      </aside>
    </div>
  </Modal>;
}
