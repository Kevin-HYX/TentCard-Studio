"use client";
import { useEffect, useState } from "react";
import { COPY } from "@/config/copy";
import { Entry } from "@/lib/domain/model";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Button, Input, Icon, LanguageToggle } from "@/components/common/Controls";

export function StudioHeader({
  active, entries, dialogOpen, projectMenu, setProjectMenu, projectSearch, setProjectSearch,
  activate, requestDelete, showName, openFile, saving, saveError, show, openDownload, layoutBusy,
}: {
  dialogOpen: boolean;
  active: Entry;
  entries: Entry[];
  projectMenu: boolean;
  setProjectMenu: (open: boolean) => void;
  projectSearch: string;
  setProjectSearch: (search: string) => void;
  activate: (id: string) => void;
  requestDelete: (entry: Entry) => void;
  showName: (entry?: Entry) => void;
  openFile: () => void;
  saving: boolean;
  saveError: string;
  show: (dialog: "spec" | "print" | "about") => void;
  openDownload: () => void;
  layoutBusy: boolean;
}) {
  const [showSaving, setShowSaving] = useState(false);
  useEffect(() => {
    if (!saving || saveError) { setShowSaving(false); return; }
    const timer = setTimeout(() => setShowSaving(true), 300);
    return () => clearTimeout(timer);
  }, [saving, saveError]);
  const matches = entries.filter(entry => entry.Project.Name.toLowerCase().includes(projectSearch.toLowerCase()));
  return (
    <header className="topbar">
      <div className="brand">
        <img className="brand-icon" src="/brand/namecard-logo.svg" alt="" width={42} height={30} />
        <strong>{COPY.app.title}</strong>
        <span className="divider" />
        <Popover open={projectMenu} onOpenChange={setProjectMenu}>
          <div className="project-picker">
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                className="project-trigger" data-tour="projects"
                aria-label={COPY.project.selectProject}
                aria-expanded={projectMenu}
              >
                <span>{active.Project.Name}</span>
                <Icon name="chevron" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="project-menu" align="start" data-dialog-open={dialogOpen}
              onKeyDown={event => {
                if (dialogOpen || event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
                const target = event.target;
                if (!(target instanceof HTMLElement) || !target.closest(".project-search,.project-options")) return;
                if (event.key === "Enter" && target.tagName === "INPUT" && matches.length) {
                  event.preventDefault();
                  activate(matches[0].Id);
                  return;
                }
                if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                const choices = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".project-choice"));
                if (!choices.length) return;
                event.preventDefault();
                const row = target.closest(".project-option");
                const index = choices.findIndex(button => button.parentElement === row);
                const next = index < 0 ? (event.key === "ArrowDown" ? 0 : choices.length - 1)
                  : (index + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
                choices[next].focus();
              }}
              onInteractOutside={event => { if (dialogOpen || (event.target instanceof Element && event.target.closest(".studio-tour-layer,.guide-floating"))) event.preventDefault(); }}>
              <div className="project-search">
                <Input
                  aria-label={COPY.project.searchProjects}
                  placeholder={COPY.project.searchPlaceholder}
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                />
              </div>
              <div className="project-menu-heading">
                <span>{COPY.project.myProjects}</span>
                <small>{COPY.project.count(entries.length)}</small>
              </div>
              <div className="project-options">
                {!matches.length && <p className="project-empty">{COPY.project.noSearchResults}</p>}
                {matches.map((entry) => (
                    <div
                      key={entry.Id}
                      className={`project-option ${entry.Id === active.Id ? "current" : ""}`}
                    >
                      <Button
                        variant="ghost"
                        className="project-choice"
                        aria-current={entry.Id === active.Id ? "true" : undefined}
                        onClick={() => activate(entry.Id)}
                      >
                        <span className="project-option-name">
                          {entry.Project.Name}
                        </span>
                      </Button>
                      <Button variant="ghost" className="project-action" icon="edit"
                        aria-label={COPY.project.renameNamed(entry.Project.Name)}
                        onClick={() => showName(entry)} />
                      <Button
                        variant="ghost"
                        className="project-action project-delete"
                        aria-label={COPY.project.deleteNamed(entry.Project.Name)}
                        onClick={() => requestDelete(entry)}
                      >
                        <Icon name="trash" />
                      </Button>
                    </div>
                  ))}
              </div>
              <div className="project-menu-footer">
                <Button variant="ghost" onClick={() => showName()}>
                  <Icon name="plus" />{COPY.project.newProject}</Button>
                <Button
                  variant="ghost"
                  onClick={openFile}
                >
                  <Icon name="import" />{COPY.project.openFile}</Button>
              </div>
            </PopoverContent>
          </div>
        </Popover>
      </div>
      <span className="save-status" role="status">
        {saveError ? COPY.project.saveFailed : saving && showSaving ? COPY.project.saving : COPY.project.saved}
      </span>
      <div className="brand-tools">
        <LanguageToggle />
        <Button size="icon" variant="ghost" icon="info" aria-haspopup="dialog" className="about-trigger"
          aria-label={COPY.about.button} title={COPY.about.button} onClick={() => show("about")} />
      </div>
      <div className="actions">
        <Button data-tour="spec" icon="settings" title={COPY.spec.toolbarTooltip(active.Project.Spec.WidthMm, active.Project.Spec.HeightMm)}
          onClick={() => show("spec")}>{COPY.spec.toolbarButton}</Button>
        <Button data-tour="backup" icon="download" onClick={openDownload}>{COPY.project.downloadConfig}</Button>
        <Button
          primary
          data-tour="print" icon="print"
          disabled={layoutBusy}
          onClick={() => show("print")}
        >{COPY.project.exportPdf}</Button>
      </div>
    </header>
  );
}
