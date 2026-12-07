"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { LayoutList, List } from "lucide-react";
import { COPY } from "@/config/copy";
import { CardProject, CardRecord, Workspace, manual } from "@/lib/domain/model";
import { CardLayout } from "@/lib/layout/layout";
import { Icon, Input, Button } from "@/components/common/Controls";
import { listWindow, revealListRow } from "@/lib/state/virtual-list";
import { Preview } from "@/components/preview/Preview";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MotionCollapse, useContentMotion } from "@/components/common/Motion";

export type CardListItem = { card: CardRecord; index: number };

export function StudioSidebar({
  project, workspace, selected, currentIndex, filtered, layouts, readLayout, changeWorkspace, pick, add, show
}: {
  project: CardProject;
  workspace: Workspace;
  selected: CardRecord | undefined;
  currentIndex: number;
  filtered: CardListItem[];
  layouts: CardLayout[];
  readLayout: (card: CardRecord) => CardLayout;
  changeWorkspace: (patch: Partial<Workspace>) => void;
  pick: (card: CardRecord, filteredIndex?: number) => void;
  add: () => void;
  show: (dialog: "import" | "roster") => void;
}) {
  const mode = workspace.SidebarMode;
  const list = useRef<HTMLDivElement>(null);
  const selectedId = selected?.Id;
  const selectedIndex = useMemo(() => filtered.length === project.Cards.length ? currentIndex
    : filtered.findIndex(row => row.index === currentIndex), [filtered, project.Cards.length, currentIndex]);
  const [windowRows, setWindowRows] = useState({ start: 0, end: 4 });
  const { length } = filtered;
  useContentMotion(list, mode, 180);
  useLayoutEffect(() => {
    const container = list.current!;
    let rowHeight: number;
    function updateWindow() {
      const next = listWindow(length, rowHeight, container.clientHeight, container.scrollTop);
      setWindowRows(previous => previous.start === next.start && previous.end === next.end ? previous : next);
    }
    function measure() {
      rowHeight = parseFloat(getComputedStyle(container).getPropertyValue("--card-row-height"));
      updateWindow();
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    container.addEventListener("scroll", updateWindow, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      container.removeEventListener("scroll", updateWindow);
      window.removeEventListener("resize", measure);
    };
  }, [length, mode]);
  useLayoutEffect(() => {
    const container = list.current!;
    const rowHeight = parseFloat(getComputedStyle(container).getPropertyValue("--card-row-height"));
    container.scrollTop = selectedIndex < 0 ? 0 : revealListRow(selectedIndex, rowHeight, container.clientHeight, container.scrollTop);
    const next = listWindow(length, rowHeight, container.clientHeight, container.scrollTop);
    setWindowRows(next);
  }, [mode, selectedId, selectedIndex, workspace.Grid, workspace.Search, workspace.Filter]);
  return (
    <aside className="sidebar">
      <div className="section-title">
        <strong>{COPY.studio.roster}</strong>
        <Button data-tour="import" icon="import" onClick={() => show("import")}>{COPY.studio.importRoster}</Button>
      </div>
      <div className="sidebar-search">
        <div className="sidebar-search-field">
          <Icon name="search" />
          <Input
            className="ant-input"
            aria-label={COPY.studio.searchCards}
            placeholder={COPY.studio.searchPlaceholder}
            value={workspace.Search}
            onChange={(e) => changeWorkspace({ Search: e.target.value })}
          />
        </div>
        <ToggleGroup type="single" value={mode} className="studio-segments sidebar-modes"
          aria-label={COPY.studio.sidebarMode}
          onValueChange={value => {
            if (value === "compact" || value === "thumbnail") changeWorkspace({ SidebarMode: value });
          }}>
          <ToggleGroupItem value="thumbnail" title={COPY.studio.thumbnailMode} aria-label={COPY.studio.thumbnailMode}><LayoutList /></ToggleGroupItem>
          <ToggleGroupItem value="compact" title={COPY.studio.compactMode} aria-label={COPY.studio.compactMode}><List /></ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="card-list" data-mode={mode} ref={list} style={{ "--list-number-width": String(project.Cards.length).length + "ch" } as React.CSSProperties}>
        {!!project.Cards.length && workspace.Search && !length && <div className="sidebar-no-matches">
          <span>{COPY.studio.noMatches}</span>
          <Button variant="ghost" onClick={() => changeWorkspace({ Search: "" })}>{COPY.studio.clearSearch}</Button>
        </div>}
        <div className="card-list-spacer" style={{ height: `calc(${length} * var(--card-row-height))` }}>
          <div className="card-list-window" style={{ top: `calc(${windowRows.start} * var(--card-row-height))` }}>
            {filtered.slice(windowRows.start, windowRows.end).map(({ card, index }, offset) => {
              const layout = layouts[index] ?? (mode === "thumbnail" ? readLayout(card) : undefined);
              return (
                <Button
                  variant="ghost"
                  key={card.Id}
                  data-card-id={card.Id}
                  aria-current={selected === card ? "true" : undefined}
                  className="card-list-row"
                  onClick={() => pick(card, windowRows.start + offset)}
                >
                  <span className="row-number">{index + 1}</span>
                  {mode === "thumbnail" && <span
                    className="list-thumbnail"
                    style={
                      {
                        "--thumbnail-ratio":
                          project.Spec.WidthMm / project.Spec.HeightMm,
                      } as React.CSSProperties
                    }
                  >
                    {layout && <Preview
                      spec={project.Spec}
                      layout={layout}
                      pixels={180}
                      label={COPY.studio.thumbnail(card.Name)}
                    />}
                  </span>}
                  <span className="list-copy">
                    <strong title={card.Name}>{card.Name}</strong>
                    {mode === "thumbnail" && <small className="list-english" title={card.English}>
                      {card.English}
                    </small>}
                  </span>
                  <span className="list-badges">
                    {layout?.fits === false && (
                      <span className="list-warning-badge">{COPY.studio.needsReview}</span>
                    )}
                    {manual(card) && (
                      <span className="list-manual-badge">{COPY.studio.adjusted}</span>
                    )}
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="sidebar-footer">
        <Button icon="plus" onClick={add}>{COPY.studio.add}</Button>
        <Button data-tour="roster" icon="edit" onClick={() => show("roster")}>{COPY.studio.editRoster}</Button>
      </div>
    </aside>
  );
}

export function StudioViewControls({ project, workspace, face, layouts, changeWorkspace, reflow }: {
  project: CardProject;
  workspace: Workspace;
  face: number;
  layouts: CardLayout[];
  changeWorkspace: (patch: Partial<Workspace>) => void;
  reflow: () => void;
}) {
  const issues = useMemo(() => layouts.reduce((n, layout) => n + Number(!layout.fits), 0), [layouts]);
  const adjusted = useMemo(() => project.Cards.reduce((n, card) => n + Number(manual(card)), 0), [project.Cards]);
  return (
    <div className="view-toolbar">
      <ToggleGroup
        type="single"
        value={workspace.Grid ? "grid" : "edit"}
        onValueChange={(value) => {
          if (value) changeWorkspace({ Grid: value === "grid" });
        }}
        className="studio-segments view-segments"
        aria-label={COPY.studio.workMode}
      >
        <ToggleGroupItem data-tour="edit" value="edit">{COPY.studio.singleEdit}</ToggleGroupItem>
        <ToggleGroupItem data-tour="grid" value="grid">{COPY.studio.gridPreview}</ToggleGroupItem>
      </ToggleGroup>
      <MotionCollapse horizontal open={workspace.Grid} className="grid-tools-motion">
        <div className="grid-tools">
          <ToggleGroup type="single" className="studio-segments grid-filters" aria-label={COPY.studio.cardFilter}
            value={String(workspace.Filter)} onValueChange={value => { if (value) changeWorkspace({ Filter: Number(value) }); }}>
            {[COPY.studio.all, COPY.studio.needsReview, COPY.studio.adjusted].map((label, i) => (
              <ToggleGroupItem key={i} value={String(i)}>
                {i === 1 && layouts.length !== project.Cards.length ? COPY.studio.filterUpdating(label) : COPY.studio.filterCount(label, i === 0
                  ? project.Cards.length
                  : i === 1
                    ? issues
                    : adjusted)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button
            className="reflow-button"
            icon="reload"
            onClick={reflow}
          >{COPY.studio.reflow}</Button>
        </div>
      </MotionCollapse>
      <ToggleGroup
        type="single"
        className="studio-segments view-segments preview-segments"
        aria-label={COPY.studio.previewMode}
        value={String(face)}
        onValueChange={(value) => {
          if (!value) return;
          changeWorkspace(
            workspace.Grid
              ? { GridPreview: +value }
              : { EditPreview: +value },
          );
        }}
      >
        <ToggleGroupItem value="0">{COPY.preview.frontOnly}</ToggleGroupItem>
        <ToggleGroupItem value="1">{COPY.preview.unfolded}</ToggleGroupItem>
        {!workspace.Grid && <ToggleGroupItem data-tour="tent" value="2">{COPY.studio.tent}</ToggleGroupItem>}
      </ToggleGroup>
    </div>
  );
}
