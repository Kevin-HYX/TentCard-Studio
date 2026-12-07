"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { useContentMotion } from "@/components/common/Motion";
import { useVisibleCardIds } from "./use-visible-card-ids";
import { fontLabel } from "@/lib/font/font-options";
import { COPY } from "@/config/copy";
import { CardProject, CardRecord, Workspace, manual } from "@/lib/domain/model";
import { CardLayout } from "@/lib/layout/layout";
import { Button } from "@/components/common/Controls";
import { EmptyCards } from "@/components/common/EmptyState";
import { GridCardPreview, SingleCardPreview } from "@/components/preview/SingleCardPreview";
import type { CardView } from "@/lib/scene/card-scene";

import { StudioViewControls, type CardListItem } from "./StudioSidebar";

function EmptySpecBar({ spec, openSpec }: { spec: CardProject["Spec"]; openSpec: () => void }) {
  const fonts = [...new Set([fontLabel(spec.ChineseFont), fontLabel(spec.EnglishFont)])].join(" / ");
  const summary = COPY.spec.currentSummary(COPY.spec.dimensions(spec.Name, spec.WidthMm, spec.HeightMm), fonts);
  return <div className="empty-spec-bar">
    <div className="empty-spec-summary" title={summary}>
      <span>{COPY.spec.currentSpec}</span>
      <strong>{spec.Name}</strong>
      <span className="empty-spec-meta">{" · "}{COPY.print.paperDimensions(spec.WidthMm, spec.HeightMm)}{" · "}{fonts}</span>
    </div>
    <Button icon="settings" onClick={openSpec} aria-haspopup="dialog">{COPY.spec.editSizeStyle}</Button>
  </div>;
}

export function StudioStage({
  project, workspace, selected, filtered, readLayout, changeWorkspace, pick, add, mainMotionRef, gridRef,
  gridPage, setGridPage, showLayoutProgress, currentIndex, currentLayout, layouts, reflow, importCards, openSpec,
}: {
  project: CardProject;
  workspace: Workspace;
  selected: CardRecord | undefined;
  filtered: CardListItem[];
  changeWorkspace: (patch: Partial<Workspace>) => void;
  pick: (card: CardRecord) => void;
  add: () => void;
  mainMotionRef: React.RefObject<HTMLElement | null>;
  gridRef: React.RefObject<HTMLDivElement | null>;
  gridPage: number;
  showLayoutProgress: boolean;
  setGridPage: (page: number) => void;
  currentIndex: number;
  currentLayout?: CardLayout;
  readLayout: (card: CardRecord) => CardLayout;
  layouts: CardLayout[];
  reflow: () => void;
  importCards: () => void;
  openSpec: () => void;
}) {
  const face = workspace.Grid ? workspace.GridPreview : workspace.EditPreview;

  const page = Math.min(gridPage, Math.max(0, Math.ceil(filtered.length / 120) - 1));
  const rows = useMemo(() => workspace.Grid ? filtered.slice(page * 120, (page + 1) * 120) : [], [workspace.Grid, filtered, page]);
  useContentMotion(gridRef, `${workspace.Name}|${workspace.Grid}|${page}|${workspace.Filter}`);
  const visible = useVisibleCardIds(gridRef, rows, workspace.Grid);

  return (
    <main className="main" data-single-preview={!workspace.Grid && !!selected && !!currentLayout} ref={mainMotionRef}>
      {!!project.Cards.length && <StudioViewControls project={project} workspace={workspace} face={face} layouts={layouts} changeWorkspace={changeWorkspace} reflow={reflow} />}
      {!project.Cards.length ? (
        <>
          <EmptySpecBar spec={project.Spec} openSpec={openSpec} />
          <EmptyCards addCard={add} importCards={importCards} />
        </>
      ) : workspace.Grid ? (
        <div className="grid-scroll" ref={gridRef}>
          <div className="card-grid">
            {rows.map(({ card, index }) => {
              const layout = layouts[index] ?? (visible.has(card.Id) ? readLayout(card) : undefined);
              return (
                <div className="preview-slot" key={card.Id}>
                  <article
                    style={
                      {
                        "--preview-ratio":
                          project.Spec.WidthMm /
                          (project.Spec.HeightMm *
                            (face === 1 ? 2 : 1)),
                      } as React.CSSProperties
                    }
                    data-card-id={card.Id}
                    aria-current={
                      selected?.Id === card.Id ? "true" : undefined
                    }
                    className={`preview-tile ${layout?.fits === false ? "needs-check" : ""} ${selected?.Id === card.Id ? "is-selected" : ""}`}
                    onClick={() => pick(card)}
                    onDoubleClick={() =>
                      changeWorkspace({
                        SelectedCardId: card.Id,
                        Grid: false,
                      })
                    }
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter")
                        changeWorkspace({
                          SelectedCardId: card.Id,
                          Grid: false,
                        });
                    }}
                    aria-label={layout?.fits === false ? COPY.studio.cardNeedsReview(card.Name) : manual(card) ? COPY.studio.cardAdjusted(card.Name) : card.Name}
                  >
                    <GridCardPreview
                      spec={project.Spec}
                      layout={visible.has(card.Id) ? layout : undefined}
                      unfolded={face === 1}
                      name={card.Name}
                    />
                    {(layout?.fits === false || manual(card)) && (
                      <span
                        className={`tile-status ${layout?.fits === false ? "warning" : "success"}`}
                      >
                        {layout?.fits === false ? COPY.studio.needsReviewBadge : COPY.studio.adjustedBadge}
                      </span>
                    )}
                  </article>
                </div>
              );
            })}
          </div>
          {workspace.Filter === 1 && layouts.length < project.Cards.length ? (
            showLayoutProgress && <p className="empty" role="status">{COPY.studio.updating}</p>
          ) : !filtered.length && (
            <div className="empty">{COPY.studio.noMatches}<br />
              <small>{COPY.studio.noMatchesHint}</small>
            </div>
          )}
          {filtered.length > 120 && (
            <div className="pagination">
              <Button
                disabled={!page}
                onClick={() => setGridPage(page - 1)}
              >{COPY.app.previousPage}</Button>
              <span>{COPY.app.pageCount(page + 1, Math.ceil(filtered.length / 120))}</span>
              <Button
                disabled={(page + 1) * 120 >= filtered.length}
                onClick={() => setGridPage(page + 1)}
              >{COPY.app.nextPage}</Button>
            </div>
          )}
        </div>
      ) : selected && currentLayout ? (
        <>
          <SingleCardPreview
            projectId={workspace.Name}
            spec={project.Spec}
            layout={currentLayout}
            name={selected.Name}
            mode={face as CardView}
            showGuides={workspace.TentGuides}
            onToggleGuides={TentGuides => changeWorkspace({ TentGuides })}
          />
          <div className="canvas-footer">
            <Button
              disabled={currentIndex <= 0}
              onClick={() => pick(project.Cards[currentIndex - 1])}
            ><ChevronLeft size={16} aria-hidden="true" />{COPY.studio.previousCard}</Button>
            <span>{COPY.app.pageCount(currentIndex + 1, project.Cards.length)}</span>
            <Button
              disabled={currentIndex + 1 >= project.Cards.length}
              onClick={() => pick(project.Cards[currentIndex + 1])}
            >{COPY.studio.nextCard}<ChevronRight size={16} aria-hidden="true" /></Button>
          </div>
        </>
      ) : (
        <EmptyCards addCard={add} importCards={importCards} />
      )}
    </main>
  );
}
