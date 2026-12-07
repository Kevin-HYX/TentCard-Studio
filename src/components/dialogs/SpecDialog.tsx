"use client";
import { userMessage } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Eye, EyeOff, Plus, Save, Copy, Trash2 } from "lucide-react";
import { MAX_SPEC_FONT_PT, Alignment, CardRecord, CardSpec, getAlignmentLabels, defaultSpec, validateSpec } from "@/lib/domain/model";
import { Measure } from "@/lib/layout/layout";
import { specOverrideImpact, type OverrideDimension } from "@/lib/domain/spec-apply";
import { nextPresetName, sameSpec } from "@/lib/domain/spec-presets";
import { submitNameOnEnter, Button, Checkbox, FontField, Input, Modal, NumberField, SelectField } from "@/components/common/Controls";
import { MotionCollapse, MotionContent, MotionPresence } from "@/components/common/Motion";
import { SpecPreview, type SpecGuide } from "@/components/preview/SpecPreview";

type ApplyPrompt = { spec: CardSpec } & (
  | { kind: "preset"; presetName: string }
  | { kind: "overrides"; presetName?: string; impact: ReturnType<typeof specOverrideImpact> }
);

type Destination = { spec: CardSpec; selected: string; isNew?: boolean } | "close";

type SpecSample = { value: string; useDefault: boolean };
export function specSamples(card?: Pick<CardRecord, "Name" | "English">) {
  return {
    Name: { value: card?.Name ?? "", useDefault: !card },
    English: { value: card?.English ?? "", useDefault: !card },
  };
}
export function specSampleText(sample: { Name: SpecSample; English: SpecSample }) {
  return {
    Name: sample.Name.useDefault ? COPY.spec.samplePrimary : sample.Name.value,
    English: sample.English.useDefault ? COPY.spec.sampleSecondary : sample.English.value,
  };
}

export function SpecDialog({ initial, cards, presets, sample, measure, persistenceError, externalError, savePreset, deletePreset, apply, close }: {
  initial: CardSpec; cards: CardRecord[]; presets: CardSpec[]; sample?: CardRecord; measure: Measure | null;
  persistenceError: string; externalError: string;
  savePreset: (spec: CardSpec, originalName?: string) => void;
  deletePreset: (name: string) => void;
  apply: (spec: CardSpec, clear?: OverrideDimension[]) => void; close: () => void;
}) {
  const alignmentLabels = getAlignmentLabels();
  const [spec, setSpec] = useState(() => structuredClone(initial));
  const [baseline, setBaseline] = useState(() => structuredClone(initial));
  const [selected, setSelected] = useState(() => presets.find(s => sameSpec(s, initial))?.Name ?? "");
  const [expanded, setExpanded] = useState(true);
  const [guide, setGuide] = useState<SpecGuide>("size");
  const [sampleText, setSampleText] = useState(() => specSamples(sample));
  const previewText = specSampleText(sampleText);
  const [deleteName, setDeleteName] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [applyPrompt, setApplyPrompt] = useState<ApplyPrompt | null>(null);
  const [syncPreset, setSyncPreset] = useState(false);
  const [confirmationSession, setConfirmationSession] = useState(0);
  const [applyError, setApplyError] = useState("");
  const [copyName, setCopyName] = useState<string | null>(null);
  const [namingPurpose, setNamingPurpose] = useState<"save" | "copy">("save");
  const [isNewDraft, setIsNewDraft] = useState(false);
  const draftNameInput = useRef<HTMLInputElement>(null);
  const namingInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Destination | null>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const preset = presets.find(s => s.Name === selected);
  const dirty = !sameSpec(spec, baseline);
  const presetChanged = !!preset && !sameSpec(spec, preset);
  useEffect(() => { if (pending) continueButton.current?.focus(); }, [pending]);
  useEffect(() => { if (isNewDraft) draftNameInput.current?.focus(); }, [isNewDraft, baseline]);
  useEffect(() => { if (copyName !== null) { namingInput.current?.focus(); namingInput.current?.select(); } }, [copyName === null]);

  const patch = (value: Partial<CardSpec>) => {
    setSpec(s => ({ ...s, ...value })); setError("");
  };
  const navigate = (destination: Destination) => {
    if (destination === "close") { close(); return; }
    setSpec(structuredClone(destination.spec)); setBaseline(structuredClone(destination.spec));
    setSelected(destination.selected); setIsNewDraft(!!destination.isNew); setCopyName(null); setDeleteName(null); setError(""); setPending(null);
  };
  const request = (destination: Destination) => {
    if (dirty || copyName !== null) setPending(destination);
    else navigate(destination);
  };
  const save = (asCopy: boolean) => {
    try {
      const next = { ...spec, Name: (asCopy ? copyName ?? "" : spec.Name).trim() };
      validateSpec(next);
      savePreset(next, asCopy ? undefined : selected || undefined);
      setSpec(next); setBaseline(structuredClone(next)); setSelected(next.Name); setIsNewDraft(false); setCopyName(null); setDeleteName(null);
      setError("");
    } catch (e) { setError(userMessage(e)); }
  };
  const beginNaming = (purpose: "save" | "copy") => {
    setNamingPurpose(purpose);
    setCopyName(nextPresetName(presets, purpose === "copy" ? COPY.spec.copyName(spec.Name.trim() || COPY.spec.newName) : spec.Name.trim() || COPY.spec.newName));
    setError("");
  };
  const saveCurrent = () => {
    if (preset || isNewDraft) save(false);
    else beginNaming("save");
  };
  const submit = () => {
    try {
      const next = { ...spec, Name: spec.Name.trim() || (!preset ? initial.Name : "") };
      validateSpec(next);
      const impact = specOverrideImpact(cards, initial, next);
      const presetToUpdate = preset && !sameSpec(next, baseline) && !sameSpec(next, preset) ? preset : undefined;
      if (impact.affectedCount) {
        setSyncPreset(false);
        setApplyPrompt({ kind: "overrides", spec: next, impact, presetName: presetToUpdate?.Name });
      } else if (presetToUpdate) {
        setApplyPrompt({ kind: "preset", spec: next, presetName: presetToUpdate.Name });
      } else {
        apply(next);
        return;
      }
      setApplyError("");
      setConfirmationSession(id => id + 1);
    } catch (e) { setError(userMessage(e)); }
  };
  const confirmApply = (next: CardSpec, presetName?: string, clear?: OverrideDimension[]) => {
    try {
      if (presetName !== undefined) savePreset(next, presetName);
      apply(next, clear);
    } catch (e) { setApplyError(userMessage(e)); }
  };
  const remove = () => {
    if (!deleteName) return;
    try {
      deletePreset(deleteName);
      setSelected(""); setIsNewDraft(false); setDeleteName(null); setError("");
    } catch (e) { setError(userMessage(e)); }
  };
  const field = (target: SpecGuide, children: ReactNode) => (
    <div className="spec-field" onPointerDown={() => setGuide(target)} onFocusCapture={() => setGuide(target)}>{children}</div>
  );

  return (
    <Modal title={COPY.spec.dialogTitle} width={expanded ? 1160 : 660} className={`spec-dialog${expanded ? " is-expanded" : ""}`} busy={applyPrompt !== null} close={() => request("close")}
      headerActions={<Button variant="ghost" aria-expanded={expanded} aria-controls="spec-preview-panel" onClick={() => setExpanded(v => !v)}>
        {expanded ? <EyeOff size={16} /> : <Eye size={16} />}{expanded ? COPY.spec.collapsePreview : COPY.spec.preview}
      </Button>}
      footer={<div className="spec-footer">
        <Button onClick={() => request("close")}>{COPY.app.cancel}</Button>
        <Button disabled={pending !== null || deleteName !== null || copyName !== null || (!!preset && !presetChanged)} onClick={saveCurrent}><Save size={15} />{preset ? COPY.spec.updatePreset : COPY.spec.savePreset}</Button>
        <Button primary onClick={submit} disabled={pending !== null || deleteName !== null || copyName !== null}>{COPY.spec.apply}</Button>
      </div>}
    >
      <div className="spec-workspace">
        <div className="spec-editor">
          <MotionCollapse open={pending !== null}>
          {pending !== null && <div className="spec-pending" role="alert">
            <strong>{COPY.spec.discardTitle}</strong>
            <p>{COPY.spec.discardHint(pending === "close" ? COPY.app.close : COPY.spec.switch)}</p>
            <div className="spec-actions">
              <Button ref={continueButton} onClick={() => setPending(null)}>{COPY.spec.continueEditing}</Button>
              <Button onClick={() => navigate(pending)}>{COPY.spec.discardAction(pending === "close" ? COPY.app.close : COPY.spec.switch)}</Button>
            </div>
          </div>}
          </MotionCollapse>
          <MotionContent motionKey={selected}>
          <fieldset disabled={pending !== null} className="spec-edit-fields" inert={pending !== null}>
            <p className="spec-scope-note">{COPY.spec.scopeNote}</p>
            <section className="spec-preset-section" aria-label={COPY.spec.managePresets}>
              <div className="spec-section-heading"><h3>{isNewDraft ? COPY.spec.newPreset : presets.length ? COPY.spec.presets : COPY.spec.currentSpec}</h3>
              </div>
              {!!presets.length && <div className="spec-preset-picker">
                <SelectField aria-label={COPY.spec.presets} value={selected} onValueChange={name => {
                  const found = presets.find(s => s.Name === name);
                  if (found) request({ spec: found, selected: found.Name });
                }}>
                  {!selected && <option value="">{isNewDraft ? COPY.spec.unsavedPreset : COPY.spec.currentSpec}</option>}
                  {presets.map(s => <option key={s.Name} value={s.Name}>{COPY.spec.dimensions(s.Name, s.WidthMm, s.HeightMm)}</option>)}
                </SelectField>
                <Button onClick={() => request({ spec: { ...defaultSpec(), Name: "" }, selected: "", isNew: true })}><Plus size={15} />{COPY.spec.create}</Button>
                {preset && <Button disabled={copyName !== null} aria-label={COPY.spec.deleteCurrent} title={COPY.spec.deleteCurrent} onClick={() => setDeleteName(preset.Name)}><Trash2 size={15} /></Button>}
              </div>}
          <MotionCollapse open={deleteName !== null}>
              {deleteName !== null && <div className="spec-delete-confirm" role="alert">
                <span>{COPY.spec.deletePrompt(deleteName)}</span>
                <div className="spec-actions"><Button onClick={() => setDeleteName(null)}>{COPY.app.cancel}</Button><Button variant="destructive" onClick={remove}>{COPY.spec.deletePreset}</Button></div>
              </div>}
          </MotionCollapse>
          <MotionCollapse open={!!preset || isNewDraft}>
              {(preset || isNewDraft) && <div className="spec-name-row">
                <label className="spec-name-label">{isNewDraft ? COPY.spec.presetName : COPY.spec.specName}<Input ref={draftNameInput} aria-label={isNewDraft ? COPY.spec.presetName : COPY.spec.specName} placeholder={isNewDraft ? COPY.spec.namePlaceholder : undefined} value={spec.Name} maxLength={200} onChange={e => patch({ Name: e.target.value })} /></label>
                {preset && <Button disabled={copyName !== null || deleteName !== null} onClick={() => beginNaming("copy")}><Copy size={15} />{COPY.spec.saveAs}</Button>}
              </div>}
          </MotionCollapse>
          <MotionCollapse open={copyName !== null}>
              {copyName !== null && <div className="spec-copy-panel">
                <label>{namingPurpose === "copy" ? COPY.spec.newPresetName : COPY.spec.presetName}<Input ref={namingInput} aria-label={namingPurpose === "copy" ? COPY.spec.newPresetName : COPY.spec.presetName} value={copyName} maxLength={200} onChange={e => { setCopyName(e.target.value); setError(""); }} onKeyDown={e => submitNameOnEnter(e, () => save(true))} /></label>
                <div className="spec-actions"><Button primary onClick={() => save(true)}>{COPY.spec.confirmSave}</Button><Button onClick={() => { setCopyName(null); setError(""); }}>{namingPurpose === "copy" ? COPY.spec.cancelSaveAs : COPY.spec.cancelSave}</Button></div>
              </div>}
          </MotionCollapse>
              <MotionCollapse open={!!(error || persistenceError || externalError)}>{(error || persistenceError || externalError) && <p className="warning" role="alert">{persistenceError || error || externalError}</p>}</MotionCollapse>
            </section>
            <section className="spec-section" aria-labelledby="spec-dimensions-heading">
              <div className="spec-section-heading"><h3 id="spec-dimensions-heading">{COPY.spec.dimensionsAndMargins}</h3></div>
              <div className="spec-form-grid">
                {field("size", <NumberField label={COPY.spec.widthMm} value={spec.WidthMm} onChange={WidthMm => patch({ WidthMm })} min={30} max={500} />)}
                {field("size", <NumberField label={COPY.spec.heightMm} value={spec.HeightMm} onChange={HeightMm => patch({ HeightMm })} min={20} max={350} />)}
                {field("top", <NumberField label={COPY.spec.topMarginMm} value={spec.TopMarginMm} onChange={TopMarginMm => patch({ TopMarginMm })} min={0} />)}
                {field("bottom", <NumberField label={COPY.spec.bottomMarginMm} value={spec.BottomMarginMm} onChange={BottomMarginMm => patch({ BottomMarginMm })} min={0} />)}
                {field("horizontal", <NumberField label={COPY.spec.horizontalMarginMm} value={spec.HorizontalMarginMm} onChange={HorizontalMarginMm => patch({ HorizontalMarginMm })} min={0} />)}
              </div>
            </section>
            {(["Chinese", "English"] as const).map((lang, i) => {
              const target = i ? "secondary" : "main", name = i ? COPY.roster.secondaryName : COPY.roster.primaryName;
              return <section className="spec-section" key={lang} aria-labelledby={`spec-${lang}-heading`}>
                <div className={`spec-section-heading spec-${target}`}><h3 id={`spec-${lang}-heading`}>{name}</h3>{i === 0 && <span>{COPY.spec.autoSizeHint}</span>}</div>
                <div className="spec-form-grid">
                  {field(target, <FontField label={COPY.spec.nameFont} value={spec[`${lang}Font`]} onChange={value => patch({ [`${lang}Font`]: value })} />)}
                  {field(target, <NumberField label={COPY.spec.nameSizeLimit} value={i ? spec.EnglishMaxFontPt : spec.MaxFontPt} onChange={value => patch(i ? { EnglishMaxFontPt: value } : { MaxFontPt: value })} min={10} max={MAX_SPEC_FONT_PT} step={0.25} />)}
                  {field(target, <NumberField label={COPY.spec.nameSpacing} value={spec[`${lang}LetterSpacingPt`]} onChange={value => patch({ [`${lang}LetterSpacingPt`]: value })} min={0} max={20} />)}
                  {field(target, <NumberField label={COPY.spec.nameLineHeight} value={spec[`${lang}LineHeight`]} onChange={value => patch({ [`${lang}LineHeight`]: value })} min={1} max={2.5} step={0.1} />)}
                </div>
              </section>;
            })}
            <section className="spec-section" aria-labelledby="spec-position-heading">
              <div className="spec-section-heading"><h3 id="spec-position-heading">{COPY.spec.positionAndGap}</h3><span>{COPY.spec.alignHint}</span></div>
              <div className="spec-form-grid">
                {field("gap", <NumberField label={COPY.spec.gapMm} value={spec.BilingualGapMm} onChange={BilingualGapMm => patch({ BilingualGapMm })} min={0} max={100} />)}
                {field("center", <label>{COPY.spec.alignment}<SelectField aria-label={COPY.spec.alignment} value={spec.VerticalAlignment} onValueChange={value => patch({ VerticalAlignment: Number(value) as Alignment })}>{alignmentLabels.map((label, i) => <option value={i} key={i}>{label}</option>)}</SelectField></label>)}
                <MotionCollapse open={spec.VerticalAlignment === 3}>{field("center", <NumberField label={COPY.spec.centerPercent} value={spec.CustomCenterPercent} onChange={CustomCenterPercent => patch({ CustomCenterPercent })} min={0} max={100} />)}</MotionCollapse>
              </div>
            </section>
          </fieldset>
          </MotionContent>
        </div>
        <MotionCollapse horizontal open={expanded} className="spec-preview-motion">
        <SpecPreview spec={spec} previewText={previewText} setPreviewText={patch => setSampleText(text => ({
          Name: patch.Name === undefined ? text.Name : { value: patch.Name, useDefault: false },
          English: patch.English === undefined ? text.English : { value: patch.English, useDefault: false },
        }))} measure={measure} guide={guide} onTextFocus={setGuide} />
        </MotionCollapse>
      </div>
      <MotionPresence>
      {applyPrompt && <Modal key={confirmationSession} title={applyPrompt.kind === "preset" ? COPY.spec.updatePrompt : COPY.spec.overridesTitle} width={540} className="spec-apply-confirm" close={() => setApplyPrompt(null)}
        footer={<div>
          <Button onClick={() => setApplyPrompt(null)}>{COPY.spec.backToEdit}</Button>
          {applyPrompt.kind === "preset" ? <>
            <Button onClick={() => confirmApply(applyPrompt.spec)}>{COPY.spec.applyOnly}</Button>
            <Button primary onClick={() => confirmApply(applyPrompt.spec, applyPrompt.presetName)}>{COPY.spec.updateAndApply}</Button>
          </> : <>
            <Button onClick={() => confirmApply(applyPrompt.spec, syncPreset ? applyPrompt.presetName : undefined, applyPrompt.impact.dimensions)}>{COPY.spec.clearAndApply}</Button>
            <Button primary onClick={() => confirmApply(applyPrompt.spec, syncPreset ? applyPrompt.presetName : undefined)}>{COPY.spec.keepAndApply}</Button>
          </>}
        </div>}
      >
        {applyPrompt.kind === "preset" ? <p>{COPY.spec.updatePromptHint(applyPrompt.presetName)}</p> : <>
          <p>{COPY.spec.overrideImpact(applyPrompt.impact.dimensions.map(key => COPY.spec.overrideDimensions[key]).join(COPY.app.listSeparator), applyPrompt.impact.affectedCount)}</p>
          {applyPrompt.impact.dimensions.includes("typography") && <p>{COPY.spec.resetTypography}</p>}
          {applyPrompt.presetName !== undefined && <label className="spec-sync-preset">
            <Checkbox checked={syncPreset} onCheckedChange={value => setSyncPreset(value === true)} />
            {COPY.spec.alsoUpdate(applyPrompt.presetName)}
          </label>}
        </>}
        <MotionCollapse open={!!applyError}>{applyError && <p className="warning" role="alert">{applyError}</p>}</MotionCollapse>
      </Modal>}
      </MotionPresence>
    </Modal>
  );
}
