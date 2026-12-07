"use client";
import { UserError, userMessage } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { LocaleProvider, useLocale } from "@/lib/state/locale";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { CardProject, CardRecord, Entry, Workspace, newCard, newWorkspace, parseProjectFile, text, validateProject } from "@/lib/domain/model";
import { CardLayout, Measure, createLayoutReader, canvasMeasure } from "@/lib/layout/layout";
import { useStudioStore } from "@/lib/state/use-studio-store";
import { Toast, type ToastMessage } from "@/components/common/Toast";
import { FontLibraryProvider, useFontLibrary } from "@/components/font/FontLibrary";
import { download } from "@/lib/layout/render";
import { filterStudioCards, firstPreviewHint, previewHintText, type PreviewHint, pageArrow, revealCard } from "@/lib/state/studio-navigation";
import { Button } from "@/components/common/Controls";
import { ImportDialog } from "@/components/dialogs/ImportDialog";
import { PrintDialog } from "@/components/dialogs/PrintDialog";
import { RosterDialog } from "@/components/dialogs/RosterDialog";
import { StudioHeader } from "./StudioHeader";
import { StudioStage } from "./StudioStage";
import { StudioSidebar } from "./StudioSidebar";
import { CardInspector } from "./CardInspector";
import { ProjectDialogs, type DeleteTarget, type ProjectForm } from "@/components/dialogs/ProjectDialogs";
import { StudioTour } from "./StudioTour";
import { observeTour, leaveTour, startTour, TOUR_STORAGE_KEY, type TourStep } from "@/lib/state/studio-tour";
import { createSampleProject } from "@/lib/domain/sample-project";
import type { Guides } from "@/lib/guide/parse-guide";
import { GuideDialog } from "@/components/dialogs/GuideDialog";
import { AboutDialog } from "@/components/dialogs/AboutDialog";
import { SpecDialog } from "@/components/dialogs/SpecDialog";
import { EmptyProjects } from "@/components/common/EmptyState";
import { MotionCollapse, MotionPresence, useContentMotion, useReducedMotion } from "@/components/common/Motion";
import { applySpecOverrides } from "@/lib/domain/spec-apply";
import { saveSpecPreset } from "@/lib/domain/spec-presets";

type Dialog = "about" | "spec" | "import" | "roster" | "print" | ProjectForm | null;
const noLayouts: CardLayout[] = [];
type LayoutBatch = { projectId: string; cards: CardRecord[]; initial: CardLayout[]; read: (card: CardRecord) => CardLayout };
export default function Studio({ guides }: {guides: Guides}) {
  return (
    <LocaleProvider>
      <FontLibraryProvider>
        <StudioWorkspace guides={guides} />
      </FontLibraryProvider>
    </LocaleProvider>
  );
}
function StudioWorkspace({ guides }: {guides: Guides}) {
  const locale = useLocale();
  const fontLibrary = useFontLibrary();
  const store = useStudioStore(),
    { entries, setEntries, workspaces, setWorkspaces } = store;
  const [modal, setDialog] = useState<Dialog>(null),
    [projectMenu, setProjectMenu] = useState(false),
    [projectSearch, setProjectSearch] = useState(""),
    [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [tour, setTour] = useState<TourStep | null>(null);
  const [session, setSession] = useState(0);
  const [welcomePhase, setWelcomePhase] = useState<"auto" | "preview" | "entering">("auto");
  const reducedMotion = useReducedMotion();
  const entering = welcomePhase === "entering";
  const [guideMode, setGuideMode] = useState<"modal" | "floating" | null>(null);
  const dialogOpen = !!modal || !!deleteTarget || guideMode === "modal";
  const dialog = typeof modal === "string" ? modal : modal?.kind;
  const [toast, setToast] = useState<ToastMessage | PreviewHint | null>(null),
    [error, setError] = useState(""),
    [operation, setOperation] = useState<"reading" | "fonts" | number | null>(null);
  const busy = operation !== null;
  const [measure, setMeasure] = useState<Measure | null>(null),
    [completed, setCompleted] = useState<{ batch: LayoutBatch; layouts: CardLayout[] } | null>(null),
    [gridPage, setGridPage] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null),
    fileRef = useRef<HTMLInputElement>(null);
  const active =
    entries.find((e) =>
      workspaces.some((w) => w.Name === e.Id && w.IsCurrent),
    ) ?? entries[0];
  const project = welcomePhase === "preview" ? undefined : active?.Project;
  const workspace = useMemo(
    () =>
      workspaces.find((w) => w.Name === active?.Id) ??
      newWorkspace(active?.Id ?? ""),
    [workspaces, active?.Id],
  );
  const cards = project?.Cards;
  const currentIndex = useMemo(() => cards?.length
    ? Math.max(0, cards.findIndex(card => card.Id === workspace.SelectedCardId)) : -1, [cards, workspace.SelectedCardId]);
  const selected = cards?.[currentIndex];
  const spec = project?.Spec;
  const projectId = active?.Id;
  const readLayout = useMemo(() => spec && measure ? createLayoutReader(spec, measure) : null, [projectId, spec, measure, locale]);
  const batch = useMemo(() => projectId && cards && readLayout
    ? { cards, projectId, read: readLayout, initial: readLayout.readBatch(cards) } : null, [projectId, cards, readLayout]);
  const layouts = completed && completed.batch === batch ? completed.layouts : batch?.initial ?? noLayouts;
  const layoutBusy = !!cards?.length && layouts.length !== cards.length;
  const [showLayoutProgress, setShowLayoutProgress] = useState(false);
  useEffect(() => {
    if (!layoutBusy) {
      setShowLayoutProgress(false);
      return;
    }
    const timer = setTimeout(() => setShowLayoutProgress(true), 180);
    return () => clearTimeout(timer);
  }, [layoutBusy]);
  const [reflowRequest, setReflowRequest] = useState<{ id: string; measure: Measure; cards: CardRecord[]; spec: CardProject["Spec"]; locale: typeof locale } | null>(null);
  const currentLayout = !workspace.Grid && selected && readLayout ? readLayout(selected) : undefined;
  const setNotice = useCallback((message: string) => setToast({ message, error: false }), []);
  useEffect(() => {
    const request = reflowRequest;
    if (!request) return;
    if (request.id !== projectId || request.measure !== measure || request.cards !== cards ||
        request.spec !== spec || request.locale !== locale) setReflowRequest(null);
    else if (!layoutBusy) {
      setReflowRequest(null);
      setNotice(COPY.studio.reflowed);
    }
  }, [reflowRequest, projectId, measure, cards, spec, locale, layoutBusy, setNotice]);
  const previewHint = !cards?.length ? null : workspace.Grid ? "grid" : workspace.EditPreview === 2 ? "3d" : null;
  useEffect(() => {
    const hint = previewHint && firstPreviewHint(previewHint, sessionStorage);
    setToast(current => hint || (current && "view" in current && current.view !== previewHint ? null : current));
  }, [previewHint]);
  const visibleToast = useMemo(() => {
    if (!toast || !("view" in toast)) return toast;
    const message = previewHintText(toast, previewHint);
    return message ? { message, error: false } : null;
  }, [toast, previewHint, locale]);
  const dismissToast = useCallback(() => setToast(null), []);
  const report = (e: unknown, fallback?: string) => {
    const message = userMessage(e, fallback);
    if (modal) setError(message);
    else setToast({ message, error: true });
  };
  useEffect(() => {
    const scroller = ".properties-content,.spec-editor,.export-settings,.studio-modal-body,.project-options,.font-results,[data-slot=select-viewport]";
    const markScroll = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.matches(scroller)) {
        event.target.toggleAttribute("data-scrolling", event.type === "scroll");
      }
    };
    document.addEventListener("scroll", markScroll, true);
    document.addEventListener("scrollend", markScroll, true);
    return () => {
      document.removeEventListener("scroll", markScroll, true);
      document.removeEventListener("scrollend", markScroll, true);
    };
  }, []);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("welcome") === "1") setWelcomePhase("preview");
    setMeasure(() => canvasMeasure());
  }, []);
  useEffect(() => {
    if (!batch || batch.initial.length === batch.cards.length) {
      setCompleted(null);
      return;
    }
    let cancelled = false;
    async function finish(current: LayoutBatch) {
      const result = current.initial.slice();
      let lastYield = performance.now();
      let lastPublished = 0;
      for (let index = result.length; index < current.cards.length; index++) {
        result.push(current.read(current.cards[index]));
        if (performance.now() - lastYield >= 8) {
          if (lastYield - lastPublished >= 50 || !lastPublished) {
            setCompleted({ batch: current, layouts: result.slice() });
            lastPublished = performance.now();
          }
          await new Promise(resolve => setTimeout(resolve, 0));
          if (cancelled) return;
          lastYield = performance.now();
        }
      }
      setCompleted({ batch: current, layouts: result });
    }
    void finish(batch);
    return () => { cancelled = true; };
  }, [batch]);
  const changeWorkspace = useCallback(
    (patch: Partial<Workspace>) => {
      if (!projectId) return;
      if ((patch.Search !== undefined && patch.Search !== workspace.Search) ||
          (patch.Filter !== undefined && patch.Filter !== workspace.Filter)) setGridPage(0);
      setWorkspaces((all) => {
        const existing =
          all.find((w) => w.Name === projectId) ?? newWorkspace(projectId);
        return [
          ...all
            .filter((w) => w.Name !== projectId)
            .map((w) => w.IsCurrent ? { ...w, IsCurrent: false } : w),
          { ...existing, ...patch, IsCurrent: true },
        ];
      });
    },
    [projectId, workspace.Search, workspace.Filter, setWorkspaces],
  );
  const changeProject = (fn: (p: CardProject) => CardProject) => {
    if (!active) return;
    setEntries((all) =>
      all.map((e) =>
        e.Id === active.Id
          ? { ...e, Project: fn(e.Project), SavedAt: new Date().toISOString() }
          : e,
      ),
    );
  };
  const changeCard = (patch: Partial<CardRecord>) => {
    if (selected)
      changeProject((p) => ({
        ...p,
        Cards: p.Cards.map((c) =>
          c.Id === selected.Id ? { ...c, ...patch } : c,
        ),
      }));
  };
  const close = () => {
    setDialog(null);
    setError("");
  };
  const show = (next: Dialog) => {
    setError("");
    setSession(id => id + 1);
    setDialog(next);
  };
  const showName = (entry?: Entry) => {
    show(entry ? { kind: "rename", id: entry.Id, name: entry.Project.Name } : { kind: "new", name: COPY.project.defaultName, preset: "" });
  };
  const openDownload = useCallback(() => {
    if (!project || busy) return;
    setError("");
    setProjectMenu(false);
    setSession(id => id + 1);
    setDialog({ kind: "download", name: project.Name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_") });
  }, [project, busy]);
  const saveFile = (downloadName: string) => {
    if (!project) return;
    try {
      const name = downloadName.trim().replace(/\.namecard$/i, "").trim();
      text(name, COPY.project.filenameLabel, 200, false);
      if (/[<>:"/\\|?*\u0000-\u001f]/.test(name) || name.endsWith("."))
        throw new UserError(COPY.project.invalidFilename);
      validateProject(project);
      download(
        JSON.stringify(project, null, 2),
        `${name}.namecard`,
        "application/json",
      );
      setDialog(null);
      setError("");
      setNotice(COPY.project.downloaded);
    } catch (e) {
      report(e);
    }
  };
  const count = cards?.length ?? 0;
  const beginTour = useCallback((replay: boolean) => {
    const first = startTour(localStorage.getItem(TOUR_STORAGE_KEY), count, replay);
    if (first) {
      if (workspace.Grid) changeWorkspace({ Grid: false });
      setTour(first);
    }
  }, [count,workspace.Grid,changeWorkspace]);
  const tourReady = !!project && store.ready && !!measure && !entering && !busy && !layoutBusy && !dialogOpen;
  useEffect(() => {
    if (tourReady && !tour) beginTour(false);
  }, [tourReady, tour, beginTour]);
  useEffect(() => {
    if (!tour) return;
    if (tour === "3b" && !workspace.Grid && workspace.EditPreview === 2) changeWorkspace({EditPreview:0});
    setTour(observeTour(tour, dialog, workspace.Grid, workspace.EditPreview, count, projectMenu));
  }, [tour, dialog, workspace.Grid, workspace.EditPreview, count, changeWorkspace,projectMenu]);
  const finishTour = (later = false) => {
    if (!tour) return;
    const exit = leaveTour(tour,later);
    if (exit.memory) localStorage.setItem(TOUR_STORAGE_KEY,exit.memory);
    close();
    setDeleteTarget(null); setProjectMenu(false);
    setTour(exit.next);
  };
  const advanceTour = () => {
    switch (tour) {
      case "1a": show("spec"); break;
      case "1b": setTour("1c"); break;
      case "1c": case "2b": case "5b":
        document.querySelector<HTMLButtonElement>('.studio-modal[data-state="open"] .studio-modal-header > button')?.click();
        break;
      case "2a": show("roster"); break;
      case "2c": {
        const sample = createSampleProject(locale).Cards;
        changeProject(p => ({ ...p, Cards: sample }));
        changeWorkspace({ Grid: false, SelectedCardId: sample[0].Id });
        break;
      }
      case "3a": changeWorkspace({Grid: true}); break;
      case "3b": changeWorkspace({Grid:false}); break;
      case "3c": changeWorkspace({EditPreview:2}); break;
      case "3d": setTour("4a"); break;
      case "4a": setTour("5a"); break;
      case "5a": show("print"); break;
      case "6a": setProjectMenu(true); break;
      case "6b": setProjectMenu(false); break;
      case "final": finishTour(); break;
    }
  };
  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    if (!project || entering || e.defaultPrevented || e.isComposing || (e.target instanceof Element && e.target.closest(".guide-floating,.guide-lightbox"))) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      if (!tour && !dialogOpen && !busy) openDownload();
      return;
    }
    if (tour || dialogOpen || busy) return;
    if (e.key === "Escape") setProjectMenu(false);
    const step = pageArrow(e);
    if (!step || !selected) return;
    const next = project.Cards[currentIndex + step];
    if (next) changeWorkspace({ SelectedCardId: next.Id });
  });
  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);
  const filter = workspace.Grid ? workspace.Filter : 0;
  const issueLayouts = filter === 1 ? layouts : noLayouts;
  const filtered = useMemo(
    () => filterStudioCards(cards ?? [], workspace.Search, filter, issueLayouts),
    [cards, workspace.Search, filter, issueLayouts],
  );
  const selectedId = selected?.Id;
  const gridReveal = useRef<"navigation" | "sidebar" | "cross-page">("navigation");
  useEffect(() => {
    if (workspace.Grid && selectedId) revealCard(gridRef.current, selectedId, gridReveal.current);
    gridReveal.current = "navigation";
  }, [workspace.Grid, selectedId, gridPage]);
  const pick = (c: CardRecord, filteredIndex?: number) => {
    changeWorkspace({ SelectedCardId: c.Id });
    if (workspace.Grid && filteredIndex !== undefined) {
      const nextPage = Math.floor(filteredIndex / 120);
      if (nextPage === gridPage && selectedId === c.Id) revealCard(gridRef.current, c.Id, "sidebar");
      else gridReveal.current = nextPage === gridPage ? "sidebar" : "cross-page";
      setGridPage(nextPage);
    }
  };
  const add = () => {
    if (!project || project.Cards.length >= 5000) {
      report(new UserError(COPY.validation.cardLimit));
      return;
    }
    const c = newCard();
    changeProject((p) => ({ ...p, Cards: [...p.Cards, c] }));
    changeWorkspace({ SelectedCardId: c.Id, Grid: false });
  };
  const activate = (id: string) => {
    setGridPage(0);
    setWorkspaces((all) => [
      ...all
        .filter((w) => w.Name !== id)
        .map((w) => w.IsCurrent ? { ...w, IsCurrent: false } : w),
      {
        ...(all.find((w) => w.Name === id) ?? newWorkspace(id)),
        IsCurrent: true,
      },
    ]);
    setProjectMenu(false);
    setError("");
  };
  const addEntry = (p: CardProject) => {
    if (entries.length >= 50)
      throw new UserError(COPY.project.projectLimit);
    const entry: Entry = {
      Id: crypto.randomUUID(),
      Project: p,
      SavedAt: new Date().toISOString(),
    };
    setEntries((all) => [entry, ...all]);
    activate(entry.Id);
    if (!project) setWelcomePhase(reducedMotion ? "auto" : "entering");
    close();
  };
  async function openFile(file: File) {
    setOperation("reading");
    setError("");
    try {
      if (file.size > 20 * 1024 * 1024)
        throw new UserError(COPY.project.fileTooLarge);
      const imported = parseProjectFile(await file.text());
      addEntry(imported);
      setNotice(COPY.project.imported);
    } catch (e) {
      report(e, COPY.project.invalidFile);
    } finally {
      setOperation(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  const exportPdf = async () => {
    if (!project || !measure || layoutBusy || busy) return;
    // 在点击事件内立即请求字体权限，满足浏览器的用户手势要求。
    const fontPromise = fontLibrary.load();
    setOperation("fonts");
    setError("");
    try {
      const local = await fontPromise;
      setOperation(0);
      const { buildPdf } = await import("@/lib/layout/pdf");
      const data = await buildPdf(project, layouts, local, measure, (n) =>
        setOperation(n),
      );
      download(
        new Uint8Array(data).buffer,
        `${project.Name}.pdf`,
        "application/pdf",
      );
      setNotice(COPY.print.pdfDownloaded);
    } catch (e) {
      report(e, COPY.print.exportFailed);
    } finally {
      setOperation(null);
    }
  };
  const mainMotionRef = useRef<HTMLElement>(null);
  const propertiesMotionRef = useRef<HTMLDivElement>(null);

  useContentMotion(propertiesMotionRef, `${active?.Id}`);
  return (
    <div className="studio-shell">
      <input
        ref={fileRef}
        type="file"
        accept=".namecard,.json"
        aria-label={COPY.studio.openFile}
        className="hidden-file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void openFile(file);
        }}
      />
      {store.loading || (store.ready && !measure) ? (
        <div className="startup-screen" aria-busy="true" role="status">
          <span className="busy-spinner" />
          <strong>{COPY.studio.loading}</strong>
        </div>
      ) : !store.ready ? (
        <div className="startup-screen startup-error" role="alert">
          <strong>{COPY.studio.loadFailed}</strong>
          <p>{store.error}</p>
          <Button primary onClick={() => void store.load()}>{COPY.studio.retryRead}</Button>
        </div>
      ) : project && readLayout ? (
        <div className={`studio ${workspace.Grid ? "grid-mode" : "edit-mode"}`} data-entering={entering} inert={entering}>
          <StudioHeader
            dialogOpen={dialogOpen}
            active={active}
            entries={entries}
            projectMenu={projectMenu}
            setProjectMenu={setProjectMenu}
            projectSearch={projectSearch}
            setProjectSearch={setProjectSearch}
            activate={activate}
            requestDelete={entry => { setSession(id => id + 1); setDeleteTarget({ id: entry.Id, name: entry.Project.Name }); }}
            showName={showName}
            openFile={() => fileRef.current?.click()}
            saving={store.saving}
            saveError={store.error}
            show={show}
            openDownload={openDownload}
            layoutBusy={layoutBusy}
          />
          <MotionCollapse open={!!store.error}>
          {store.error && (
            <div className="storage-error" role="alert">
              <span>{store.error}</span>
              <Button onClick={store.retrySave}>{COPY.studio.retrySave}</Button>
              <Button onClick={openDownload}>{COPY.studio.downloadBackup}</Button>
            </div>
          )}
          </MotionCollapse>
          <div className={`workspace${!selected ? " workspace-empty" : ""}`} inert={busy}>
            <StudioSidebar
              currentIndex={currentIndex}
              readLayout={readLayout}
              layouts={layouts}
              project={project}
              workspace={workspace}
              selected={selected}
              filtered={filtered}
              changeWorkspace={changeWorkspace}
              pick={pick}
              add={add}
              show={show}
            />
            <StudioStage
              openSpec={() => show("spec")}
              readLayout={readLayout}
              project={project}
              workspace={workspace}
              selected={selected}
              filtered={filtered}
              changeWorkspace={changeWorkspace}
              pick={pick}
              add={add}
              mainMotionRef={mainMotionRef}
              gridRef={gridRef}
              showLayoutProgress={layoutBusy && showLayoutProgress}
              gridPage={gridPage}
              setGridPage={setGridPage}
              currentIndex={currentIndex}
              currentLayout={currentLayout}
              layouts={layouts}
              importCards={() => show("import")}
              reflow={() => {
                setMeasure(() => canvasMeasure());
                setNotice(COPY.studio.reflowed);
              }}
            />
            <MotionCollapse horizontal open={!workspace.Grid && !!selected} className="properties-motion">
            {selected && currentLayout && (
              <CardInspector
                openSpec={() => show("spec")}
                selected={selected}
                spec={project.Spec}
                workspace={workspace}
                currentLayout={currentLayout}
                propertiesMotionRef={propertiesMotionRef}
                changeCard={changeCard}
                changeWorkspace={changeWorkspace}
                removeCard={() => {
                  changeProject((p) => ({
                    ...p,
                    Cards: p.Cards.filter((c) => c.Id !== selected.Id),
                  }));
                  changeWorkspace({
                    SelectedCardId:
                      project.Cards[Math.max(0, currentIndex - 1)]?.Id ??
                      null,
                  });
                }}
              />
            )}
            </MotionCollapse>
          </div>
        </div>
      ) : null}
      {store.ready && !store.loading && measure && (!project || entering) && (
        <EmptyProjects openAbout={() => show("about")} createProject={() => showName()} openProject={() => fileRef.current?.click()}
          entering={entering} reducedMotion={reducedMotion} measure={measure} stageRef={mainMotionRef}
          busy={busy} finishEntry={() => setWelcomePhase("auto")} />
      )}
      <Toast message={visibleToast} progress={dialog === "print" ? "" : operation === "reading" ? COPY.project.reading : layoutBusy && showLayoutProgress ? COPY.studio.updating : ""} dismiss={dismissToast} />
      <MotionPresence>
        {dialog === "about" && <AboutDialog key={session} close={close} openGuide={() => { close(); setGuideMode("modal"); }} />}
      </MotionPresence>
      {guideMode && measure && <GuideDialog guides={guides} outerLocale={locale} measure={measure} mode={project ? guideMode : "modal"}
        changeMode={setGuideMode} close={() => setGuideMode(null)} replayTour={project ? () => {
          close(); setDeleteTarget(null); setProjectMenu(false); setGuideMode(null); beginTour(true);
        } : undefined} />}
      {tour && project && <StudioTour step={tour} next={advanceTour} finish={finishTour}/>}
      <ProjectDialogs key={session}
        form={typeof modal === "object" ? modal : null}
        changeForm={setDialog}
        presets={store.presets}
        canDownload={!!project}
        create={addEntry}
        rename={(id, name) => {
          setEntries(all => all.map(entry => entry.Id === id
            ? { ...entry, Project: { ...entry.Project, Name: name }, SavedAt: new Date().toISOString() }
            : entry));
          close();
        }}
        saveFile={saveFile}
        deleteTarget={deleteTarget}
        cancelDelete={() => setDeleteTarget(null)}
        error={error}
        clearError={() => setError("")}
        report={report}
        close={close}
        confirmDelete={id => {
          if (id === projectId) setGridPage(0);
          setEntries((all) => all.filter((e) => e.Id !== id));
          setWorkspaces((all) =>
            all.filter((w) => w.Name !== id),
          );
          setDeleteTarget(null);
        }}
      />
      <MotionPresence>
      {project && dialog === "spec" && (
        <SpecDialog key={session}
          externalError={error}
          initial={project.Spec}
          cards={project.Cards}
          presets={store.presets}
          close={close}
          sample={selected}
          measure={measure}
          persistenceError={store.error}
          savePreset={(spec, originalName) => {
            store.setPresets(saveSpecPreset(store.presets, spec, originalName));
          }}
          deletePreset={(name) => {
            store.setPresets(all => all.filter(spec => spec.Name !== name));
          }}
          apply={(Spec, clear = []) => {
            changeProject(p => ({ ...p, Spec, Cards: applySpecOverrides(p.Cards, clear) }));
            close();
          }}
        />
      )}
      </MotionPresence>
      <MotionPresence>
      {project && dialog === "import" && (
        <ImportDialog key={session}
          existingCount={project.Cards.length}
          replace={workspace.ReplaceImport}
          skip={workspace.SkipInvalid}
          setOptions={(ReplaceImport, SkipInvalid) =>
            changeWorkspace({ ReplaceImport, SkipInvalid })
          }
          close={close}
          apply={(cards, replace) => {
            const next = {
              ...project,
              Cards: replace ? cards : [...project.Cards, ...cards],
            };
            validateProject(next);
            changeProject(() => next);
            changeWorkspace({ SelectedCardId: cards[0].Id });
            close();
            setNotice(COPY.studio.importedCards(cards.length));
          }}
        />
      )}
      </MotionPresence>
      <MotionPresence>
      {project && dialog === "roster" && (
        <RosterDialog key={session}
          notify={setNotice}
          project={project}
          close={close}
          apply={(Cards) => {
            changeProject((p) => ({ ...p, Cards }));
            close();
          }}
        />
      )}
      </MotionPresence>
      <MotionPresence>
      {project && dialog === "print" && (
        <PrintDialog key={session}
          notify={setNotice}
          externalError={error}
          fontError={fontLibrary.error}
          retryFonts={() => {
            setError("");
            void fontLibrary.load().catch(report);
          }}
          progress={typeof operation === "number" ? COPY.print.pdfProgress(operation) :
            operation === "fonts" || fontLibrary.loading ? COPY.font.preparingFonts : layoutBusy ? COPY.studio.updating : ""}
          project={project}
          layouts={layouts}
          update={(patch) =>
            changeProject((p) => ({ ...p, Print: { ...p.Print, ...patch } }))
          }
          initialPage={workspace.PrintPage}
          onPage={(PrintPage) => changeWorkspace({ PrintPage })}
          close={close}
          busy={busy || layoutBusy || fontLibrary.loading}
          exportPdf={() => void exportPdf()}
        />
      )}
      </MotionPresence>
    </div>
  );
}
