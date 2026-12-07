"use client";
import { useEffect, useMemo, useState } from "react";
import { LayoutList, List } from "lucide-react";
import { getCopy, type CopyCatalog, type Locale } from "@/config/copy";
import { Button, Icon, NumberField, Checkbox, Input, SelectField, Textarea } from "@/components/common/Controls";
import { MotionCollapse, MotionContent, useReducedMotion } from "@/components/common/Motion";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Slider } from "@/components/ui/slider";
import { Preview, MarginGuides } from "@/components/preview/Preview";
import { SingleCardPreview, GridCardPreview } from "@/components/preview/SingleCardPreview";
import { calculate, editableOverrides, type Measure } from "@/lib/layout/layout";
import { createSampleProject } from "@/lib/domain/sample-project";
import { defaultPrint, type CardRecord, type CardSpec } from "@/lib/domain/model";
import { cropSegments, paperSize } from "@/lib/layout/print-layout";
import type { CardView } from "@/lib/scene/card-scene";
import type { SliceId } from "@/lib/guide/parse-guide";

type Sandbox = { c: CopyCatalog; spec: CardSpec; cards: CardRecord[]; measure: Measure };

function Options({ label, values, value, select }: { label: string; values: string[]; value: number; select: (v: number) => void }) {
  return <ToggleGroup type="single" aria-label={label} className="studio-segments" value={String(value)}
    onValueChange={v => { if (v) select(Number(v)); }}>
    {values.map((name, i) => <ToggleGroupItem key={i} value={String(i)}>{name}</ToggleGroupItem>)}
  </ToggleGroup>;
}
function Range({ label, value, min, max, change }: { label: string; value: number; min: number; max: number; change: (v: number) => void }) {
  return <div className="guide-range"><NumberField label={label} value={value} min={min} max={max} step={1} onChange={change}/>
    <Slider min={min} max={max} aria-label={label} value={[value]} onValueChange={([v]) => change(v)} />
  </div>;
}
function Entries({ c }: Sandbox) {
  const [entry, setEntry] = useState(2);
  const [cycling, setCycling] = useState(true);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || !cycling) return;
    const timer = setInterval(() => setEntry(i => (i + 1) % 6), 4200);
    return () => clearInterval(timer);
  }, [reduced, cycling]);
  const names=[c.locale.switchLabel,c.about.button,c.spec.toolbarButton,c.project.downloadConfig,c.project.exportPdf,c.guide.sampleName];
  const icons=["globe","info","settings","download","print"] as const;
  function button(i:number) {
    return <Button key={i} icon={icons[i]} aria-label={names[i]} title={names[i]} aria-pressed={entry===i}
      primary={i===4} className={i===5 ? "project-trigger" : undefined}
      onClick={()=>{setCycling(false);setEntry(i);}}>{i!==1 && names[i]}{i===5 && <Icon name="chevron"/>}</Button>;
  }
  return <><header className="topbar guide-entry-tools" onFocus={()=>setCycling(false)}>
    <div className="brand"><img className="brand-icon" alt="" src="/brand/namecard-logo.svg" width={32} height={24}/>
      <strong>{c.app.title}</strong><span className="divider"/><div className="project-picker">{button(5)}</div></div>
    <span className="save-status">{c.project.saved}</span><div className="brand-tools">{button(0)}{button(1)}</div>
    <div className="actions">{button(2)}{button(3)}{button(4)}</div>
  </header><MotionCollapse open><MotionContent motionKey={entry}><p>{entry===5 ? c.guide.projectHint : c.guide.entryHints[entry]}</p></MotionContent></MotionCollapse></>;
}
function Margins({ c, spec, cards, measure }: Sandbox) {
  const [large, setLarge] = useState(false), [margin, setMargin] = useState(10), [size, setSize] = useState(40);
  const [play, setPlay] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!play) return;
    if (reduced) { setPlay(false); return; }
    const start = performance.now();
    const timer = setInterval(() => {
      const phase = (performance.now() - start) / 1400;
      setMargin(Math.round(17.5 - 12.5 * Math.cos(phase))); setSize(Math.round(40 + 16 * Math.sin(phase)));
    }, 100);
    return () => clearInterval(timer);
  }, [play, reduced]);
  const height = large ? 110 : 100;
  const draft = { ...spec, WidthMm: large ? 200 : 150, HeightMm: height, BottomMarginMm: margin, MaxFontPt: size,
    VerticalAlignment: 3 as const, CustomCenterPercent: (height + spec.TopMarginMm - margin) / (2 * height) * 100 };
  const auto = calculate(cards[0], draft, measure);
  const locked = { ...cards[4], VerticalAlignmentOverride: null, Overrides: { ...editableOverrides(cards[4], draft, auto), MainSizePt: 36, EnglishSizePt: 18 } };
  return <div className="guide-spec-layout"><div className="guide-spec-editor"><section className="spec-preset-section"><h3>{c.spec.managePresets}</h3><div className="spec-preset-picker">
    <div className="guide-preset" onPointerDownCapture={() => setPlay(false)} onKeyDownCapture={() => setPlay(false)}><SelectField aria-label={c.spec.presets} value={Number(large)} onValueChange={v => { setPlay(false); setLarge(v === "1"); }}>
      <option value="0">{c.spec.dimensions(c.spec.defaultName, 150, 100)}</option>
      <option value="1">{c.spec.dimensions(c.guide.large, 200, 110)}</option>
    </SelectField></div><Button disabled={reduced} onClick={() => setPlay(!play)}>{play ? c.guide.stop : c.guide.demo}</Button>
    </div></section><section className="spec-section" onPointerDown={() => setPlay(false)} onKeyDown={() => setPlay(false)}>
    <Range label={c.spec.bottomMarginMm} value={margin} min={5} max={30} change={setMargin} />
    <Range label={c.spec.nameSizeLimit} value={size} min={24} max={56} change={setSize} />
    </section></div><div className="spec-preview guide-proof-pair">{[auto, calculate(locked, draft, measure)].map((layout, i) =>
      <div className="guide-sheet" key={i}><Preview spec={draft} layout={layout} label={c.preview.liveCard} />
        <MarginGuides spec={draft} labels={c.preview} /><i className="guide-holder" aria-hidden="true" />
        <span className={i ? "list-manual-badge" : "guide-auto"}>{i ? c.studio.adjusted : c.guide.auto} · {c.print.measurement(layout.mainSize,c.print.points)}</span>
      </div>)}</div></div>;
}
function Roster({ c, spec, cards, measure }: Sandbox) {
  const [query, search] = useState(""), [mode, setMode] = useState("thumbnail"), [selected, pick] = useState(0);
  const rows = [cards[0], cards[4], { ...cards[1], Name: "" }];
  const matches = rows.map((card,i) => ({card,i})).filter(({card}) =>
    (card.Name + " " + card.English).toLowerCase().includes(query.trim().toLowerCase()));
  const [action, explain] = useState<number | null>(null);
  const shown = matches.some(row => row.i === selected) ? selected : matches[0]?.i;
  return <><aside className="sidebar"><div className="section-title"><strong>{c.studio.roster}</strong>
    <Button icon="import" onClick={()=>explain(0)}>{c.studio.importRoster}</Button></div>
    <div className="sidebar-search"><div className="sidebar-search-field"><Icon name="search"/><Input aria-label={c.studio.searchCards} placeholder={c.studio.searchPlaceholder} value={query} onChange={e => {search(e.target.value);explain(null);}} /></div>
    <ToggleGroup type="single" value={mode} className="studio-segments sidebar-modes" aria-label={c.studio.sidebarMode} onValueChange={v => v && setMode(v)}>
      <ToggleGroupItem value="thumbnail" aria-label={c.studio.thumbnailMode}><LayoutList size={16}/></ToggleGroupItem>
      <ToggleGroupItem value="compact" aria-label={c.studio.compactMode}><List size={16}/></ToggleGroupItem>
    </ToggleGroup></div>
    <div className="guide-list card-list" data-mode={mode}>{matches.map(({card,i}) =>
      <Button className="card-list-row" aria-current={i === shown || undefined} key={i} onClick={() => {pick(i);explain(null);}}>
        <span className="row-number">{i + 1}</span>{mode === "thumbnail" && <span className="list-thumbnail"><Preview spec={spec} layout={calculate(card,spec,measure)} label={c.preview.liveCard} pixels={180} /></span>}
        <span className="list-copy"><strong>{card.Name || c.roster.requiredPrimary}</strong>{mode === "thumbnail" && <small>{card.English}</small>}</span>
        {i > 0 && <span className={i === 1 ? "list-manual-badge" : "list-warning-badge"}>{i === 1 ? c.studio.adjusted : c.studio.needsReview}</span>}
      </Button>)}</div><div className="sidebar-footer"><Button icon="plus" onClick={()=>explain(1)}>{c.studio.add}</Button>
      <Button icon="edit" onClick={()=>explain(2)}>{c.studio.editRoster}</Button></div></aside><p>{action!==null ? c.guide.rosterActions[action] : shown === undefined ? c.studio.noMatches : c.guide.rowHints[shown]}</p></>;
}
function Inspector({ c, spec, cards, measure, openStyle }: Sandbox & { openStyle: () => void }) {
  const [typed, setTyped] = useState<string | null>(null), [lineBreak, setLineBreak] = useState(false);
  const [size, setSize] = useState<number | null>(null);
  const initial = c.guide.names[2].replace("\n"," ");
  const name = typed ?? (lineBreak ? c.guide.names[2] : initial), changed = name !== initial || size !== null;
  const card = { ...cards[2], Name: name };
  const auto = calculate(card, spec, measure);
  const layout = size === null ? auto : calculate({ ...card, Overrides: { ...editableOverrides(card,spec,auto), MainSizePt: size } },spec,measure);
  return <div className="guide-inspector"><div className="guide-proof-stage"><div className="guide-sheet"><Preview spec={spec} layout={layout} label={c.preview.liveCard}/></div></div>
    <aside className="properties"><div className="properties-title"><strong>{c.studio.currentCard}</strong>
    {changed && <Button icon="reload" className="restore-layout" onClick={() => { setTyped(null); setLineBreak(false); setSize(null); }}>{c.studio.restoreAuto}</Button>}</div>
    <MotionCollapse open={changed}>{changed && <div className="inspector-scope-bar"><span>{c.spec.cardScope}</span><button onClick={openStyle}>{c.spec.openGlobal}</button></div>}</MotionCollapse>
    <section className="property-section"><h3>{c.studio.content}</h3><label>{c.roster.primaryName} <span className="name-newline-hint">{c.studio.newlineHint}</span><Textarea aria-label={c.roster.primaryNameInput} rows={2} maxLength={2000} value={name} onChange={e => setTyped(e.target.value)} /></label>
    <Button onClick={() => { setTyped(null); setLineBreak(true); }}>{c.guide.tryBreak}</Button>
    </section><section className="property-section"><h3>{c.studio.typography}</h3>
      <NumberField className="property-row" label={c.studio.fontSize} value={size ?? auto.mainSize} min={6} max={200} onChange={setSize}/></section></aside></div>;
}
function Stage({c, spec, cards, measure}: Sandbox) {
  const [grid, setGrid] = useState(0), [face, setFace] = useState(2), [filter, setFilter] = useState(0);
  const [picked, pick] = useState(0), [guides, setGuides] = useState(true);
  const rows = [cards[0], {...cards[1], Name:""}, cards[4]];
  const card = rows[picked], layout = calculate(card,spec,measure);
  return <div className="main guide-demo-stage"><div className="view-toolbar guide-tools">
    <Options label={c.studio.workMode} values={[c.studio.singleEdit,c.studio.gridPreview]} value={grid} select={setGrid}/>
    {grid ? <Options label={c.studio.cardFilter} values={[c.studio.all,c.studio.needsReview,c.studio.adjusted]} value={filter} select={setFilter}/> :
      <Options label={c.studio.previewMode} values={[c.preview.frontOnly,c.preview.unfolded,c.studio.tent]} value={face} select={setFace}/>}
    </div>{grid ? <div className="guide-grid">{rows.map((row,i) => (!filter || i === filter) && <button className="preview-tile" key={row.Id} aria-label={row.Name || c.roster.requiredPrimary}
      onDoubleClick={() => { pick(i);setGrid(0); }} onKeyDown={e => { if (e.key === "Enter") {pick(i);setGrid(0);} }}>
      <GridCardPreview name={row.Name || row.English} backLabel={c.preview.backSide(row.Name || row.English)} spec={spec} layout={calculate(row,spec,measure)} unfolded={false}/>
      {i > 0 && <span className={i === 1 ? "list-warning-badge" : "list-manual-badge"}>{i === 1 ? c.studio.needsReview : c.studio.adjusted}</span>}
    </button>)}</div> : <SingleCardPreview spec={spec} layout={layout} name={card.Name || card.English} labels={c.preview}
      projectId="guide" mode={face as CardView} showGuides={guides} onToggleGuides={setGuides}/>}</div>;
}
function Print({c,spec,cards,measure}: Sandbox) {
  const layout=useMemo(()=>calculate(cards[0],spec,measure),[cards,spec,measure]);
  const [marks, setMarks] = useState(1), [fold, setFold] = useState(true), [fit, setFit] = useState(0);
  const print = {...defaultPrint(), CropMarks:marks!==0, CropStyle:marks===2 ? "border" as const : "corners" as const};
  const [width,height]=paperSize(print), w=spec.WidthMm, h=2*spec.HeightMm;
  const x=(width-w)/2, y=(height-h)/2;
  return <div className="print-layout guide-print-layout"><div className="guide-proof-stage">
    <svg viewBox={`0 0 ${width} ${height}`} className="guide-print" role="img" aria-label={c.print.paperPreview}>
      {fit===1 && <rect className="guide-reference" x={x} y={y} width={w} height={h}/>}
      <g transform={fit ? `translate(${width*.03} ${height*.03}) scale(.94)` : undefined}><g transform={`translate(${x} ${y})`}>
        <rect className="guide-print-card" width={w} height={h}/>
        <foreignObject width={w} height={h}><Preview spec={spec} layout={layout} unfolded foldLine={fold} label={c.preview.unfolded}/></foreignObject>
        {cropSegments(spec,print).map(({x1,y1,x2,y2,width},i)=><line key={i} className="guide-crop" x1={x1} x2={x2} y1={y1} y2={y2} strokeWidth={width * 25.4 / 72}/>)}
      </g></g></svg></div><section className="export-section guide-print-settings"><h3>{c.print.settings}</h3>
      <Options label={c.print.cropStyle} values={[c.print.noMarks,c.print.corners,c.print.border]} value={marks} select={setMarks}/>
      <label><Checkbox checked={fold} onCheckedChange={v => setFold(v === true)}/>{c.print.foldLine}</label>
      <Options label={c.print.settings} values={[c.guide.actual,c.guide.fit]} value={fit} select={setFit}/>
      {fit === 1 && <p>{c.guide.shrink}</p>}<p className="print-warning">{c.print.actualSize}</p></section></div>;
}

export function GuideUiSlice({ id, locale, measure, openStyle }: { id: SliceId; locale: Locale; measure: Measure; openStyle: () => void }) {
  const c = getCopy(locale);
  const project = useMemo(() => createSampleProject(locale), [locale]);
  const props = { c, measure, cards: project.Cards, spec: project.Spec };
  const components = { "topbar-entries": Entries, "spec-margins-batch": Margins, "roster-list-slice": Roster,
    "stage-grid-3d-slice": Stage, "print-marks-scale-slice": Print };
  const Slice = id === "inspector-newline-slice" ? Inspector : components[id];
  return <div className="guide-slice" data-slice={id}><Slice {...props} openStyle={openStyle}/></div>;
}
