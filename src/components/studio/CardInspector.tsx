"use client";
import { COPY } from "@/config/copy";
import { MAX_SPEC_FONT_PT, Alignment, CardRecord, CardSpec, Workspace, TextOverrides, getAlignmentLabels, manual } from "@/lib/domain/model";
import { CardLayout, editableOverrides } from "@/lib/layout/layout";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Button, FontField, Icon, NumberField, SelectField, Textarea } from "@/components/common/Controls";
import { MotionCollapse } from "@/components/common/Motion";

export function CardInspector({
  selected, spec, workspace, currentLayout, propertiesMotionRef, changeCard, changeWorkspace, removeCard, openSpec
}: {
  selected: CardRecord;
  spec: CardSpec;
  workspace: Workspace;
  currentLayout: CardLayout;
  propertiesMotionRef: React.RefObject<HTMLDivElement | null>;
  changeCard: (patch: Partial<CardRecord>) => void;
  changeWorkspace: (patch: Partial<Workspace>) => void;
  removeCard: () => void;
  openSpec: () => void;
}) {
  const alignmentLabels = getAlignmentLabels();
  const isManual = manual(selected);
  const changeManual = (patch: Partial<TextOverrides>) =>
    changeCard({ Overrides: { ...editableOverrides(selected, spec, currentLayout), ...patch } });
  const reset = () =>
    changeCard({
      Overrides: null,
      VerticalAlignmentOverride: null,
      ChineseFontOverride: null,
      EnglishFontOverride: null,
      CustomCenterPercent: 50,
    });
  const en = workspace.EnglishEditing, o = selected.Overrides;
  const cardFont = en ? (selected.EnglishFontOverride ?? spec.EnglishFont) : (selected.ChineseFontOverride ?? spec.ChineseFont);
  const cardAlignment = selected.VerticalAlignmentOverride ?? spec.VerticalAlignment;
  return (
    <aside className="properties">
      <div className="properties-content" ref={propertiesMotionRef}>
        <div className="properties-title">
          <h2>{COPY.studio.currentCard}</h2>
          {isManual && (
            <Button
              className="restore-layout"
              icon="reload"
              onClick={reset}
            >{COPY.studio.restoreAuto}</Button>
          )}
        </div>
        <MotionCollapse open={isManual}>
          {isManual && (
            <div className="inspector-scope-bar">
              <span>{COPY.spec.cardScope}</span>
              <button type="button" onClick={openSpec} aria-haspopup="dialog">{COPY.spec.openGlobal}</button>
            </div>
          )}
        </MotionCollapse>
        <section className="property-section">
          <h3>{COPY.studio.content}</h3>
          <label className="property-row">
            <span>{COPY.roster.primaryName}<small className="name-newline-hint">{COPY.studio.newlineHint}</small></span>
            <Textarea
              aria-label={COPY.roster.primaryNameInput}
              value={selected.Name}
              rows={2}
              maxLength={2000}
              onChange={(e) => changeCard({ Name: e.target.value })}
            />
          </label>
          <label className="property-row">
            <span>{COPY.roster.secondaryName}<small className="name-newline-hint">{COPY.studio.newlineHint}</small></span>
            <Textarea
              aria-label={COPY.roster.secondaryNameInput}
              value={selected.English}
              rows={2}
              maxLength={2000}
              onChange={(e) =>
                changeCard({ English: e.target.value })
              }
            />
          </label>
        </section>
        <section className="property-section">
          <div className="property-section-heading">
            <h3>{COPY.studio.typography}</h3>
            <ToggleGroup
              type="single"
              value={en ? "en" : "zh"}
              onValueChange={(value) => {
                if (value)
                  changeWorkspace({ EnglishEditing: value === "en" });
              }}
              className="studio-segments language-segments"
              aria-label={COPY.studio.editingLevel}
            >
              <ToggleGroupItem value="zh">{COPY.roster.primaryName}</ToggleGroupItem>
              <ToggleGroupItem value="en">{COPY.roster.secondaryName}</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <FontField
            label={COPY.studio.font}
            sample={en ? selected.English : selected.Name}
            value={cardFont}
            onChange={(value) =>
              changeCard(
                en
                  ? { EnglishFontOverride: value }
                  : { ChineseFontOverride: value },
              )
            }
          />
          <NumberField
            className="property-row"
            label={COPY.studio.fontSize}
            value={
              en ? currentLayout.englishSize : currentLayout.mainSize
            }
            onChange={(value) =>
              changeManual(
                en ? { EnglishSizePt: value } : { MainSizePt: value },
              )
            }
            min={6}
            max={en ? MAX_SPEC_FONT_PT : 200}
          />
          <NumberField
            className="property-row"
            label={COPY.studio.letterSpacing}
            value={
              en
                ? o
                  ? (o.EnglishLetterSpacingPt ?? o.LetterSpacingPt)
                  : spec.EnglishLetterSpacingPt
                : (o?.LetterSpacingPt ?? spec.ChineseLetterSpacingPt)
            }
            onChange={(value) =>
              changeManual(
                en
                  ? { EnglishLetterSpacingPt: value }
                  : { LetterSpacingPt: value },
              )
            }
            min={0}
            max={20}
          />
          <NumberField
            className="property-row"
            label={COPY.studio.lineHeight}
            value={
              en
                ? o
                  ? (o.EnglishLineHeight ?? o.LineHeight)
                  : spec.EnglishLineHeight
                : (o?.LineHeight ?? spec.ChineseLineHeight)
            }
            onChange={(value) =>
              changeManual(
                en
                  ? { EnglishLineHeight: value }
                  : { LineHeight: value },
              )
            }
            min={1}
            max={2.5}
            step={0.1}
          />
        </section>
        <section className="property-section">
          <h3>{COPY.studio.position}</h3>
          <label className="property-row">
            <span>{COPY.studio.verticalAlignment}</span>
            <SelectField
              aria-label={COPY.studio.verticalAlignment}
              value={selected.VerticalAlignmentOverride ?? -1}
              onValueChange={(value) =>
                changeCard({
                  VerticalAlignmentOverride:
                    +value === -1 ? null : (+value as Alignment),
                })
              }
            >
              <option value={-1}>{COPY.studio.followSpec(alignmentLabels[spec.VerticalAlignment])}</option>
              {alignmentLabels.map((l, i) => (
                <option key={i} value={i}>
                  {l}
                </option>
              ))}
            </SelectField>
          </label>
          <MotionCollapse open={cardAlignment === 3}>
          {cardAlignment === 3 && (
            <NumberField
              className="property-row"
              label={COPY.studio.centerPercent}
              value={
                selected.VerticalAlignmentOverride === null
                  ? spec.CustomCenterPercent
                  : selected.CustomCenterPercent
              }
              onChange={(CustomCenterPercent) =>
                changeCard({
                  VerticalAlignmentOverride: 3,
                  CustomCenterPercent,
                })
              }
              min={0}
              max={100}
            />
          )}
          </MotionCollapse>
          <NumberField
            className="property-row"
            label={COPY.studio.offsetX}
            value={o?.OffsetXmm ?? 0}
            onChange={(OffsetXmm) => changeManual({ OffsetXmm })}
            min={-500}
            max={500}
          />
          <NumberField
            className="property-row"
            label={COPY.studio.offsetY}
            value={o?.OffsetYmm ?? 0}
            onChange={(OffsetYmm) => changeManual({ OffsetYmm })}
            min={-500}
            max={500}
          />
        </section>
      </div>
      <div className="property-bottom">
        <MotionCollapse open={!currentLayout.fits}>
        {!currentLayout.fits && (
          <p className="property-warning">
            {currentLayout.issues.join(COPY.app.issueSeparator)}
          </p>
        )}
        </MotionCollapse>
        <div className="card-actions">
          <Button
            variant="ghost"
            className="delete-card-button"
            onClick={removeCard}
          >
            <Icon name="trash" />{COPY.studio.deleteCard}</Button>
        </div>
      </div>
    </aside>
  );
}
