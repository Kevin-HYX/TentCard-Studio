"use client";
import { UserError } from "@/lib/user-error";
import { createSampleProject } from "@/lib/domain/sample-project";
import { COPY, getLocale } from "@/config/copy";
import { CardProject, CardSpec, defaultSpec, newProject, text } from "@/lib/domain/model";
import { Button, Input, Modal, SelectField, submitNameOnEnter } from "@/components/common/Controls";
import { MotionPresence } from "@/components/common/Motion";

export type DeleteTarget = { id: string; name: string };

export type ProjectForm =
  | { kind: "new"; name: string; preset: string }
  | { kind: "rename"; id: string; name: string }
  | { kind: "download"; name: string };

export function ProjectDialogs({
  form, changeForm, presets, canDownload, create, rename, saveFile,
  deleteTarget, cancelDelete, confirmDelete, error, clearError, report, close,
}: {
  form: ProjectForm | null;
  changeForm: (form: ProjectForm) => void;
  presets: CardSpec[];
  canDownload: boolean;
  create: (project: CardProject) => void;
  rename: (id: string, name: string) => void;
  saveFile: (name: string) => void;
  deleteTarget: DeleteTarget | null;
  cancelDelete: () => void;
  confirmDelete: (id: string) => void;
  error: string;
  clearError: () => void;
  report: (error: unknown) => void;
  close: () => void;
}) {
  function saveName(draft: Extract<ProjectForm, { kind: "new" | "rename" }>, sample = false) {
    try {
      const name = draft.name.trim();
      if (!sample) text(name, COPY.project.name, 200, false);
      if (draft.kind === "rename") {
        rename(draft.id, name);
      } else {
        const spec = draft.preset ? presets.find(s => s.Name === draft.preset) : defaultSpec();
        if (!spec) throw new UserError(COPY.project.missingPreset);
        create(sample ? createSampleProject(getLocale(), spec) : newProject(name, spec));
      }
    } catch (e) {
      report(e);
    }
  }
  return (
    <>
      <MotionPresence>
      {form?.kind === "download" && canDownload && (
        <Modal
          title={COPY.project.downloadConfig}
          width={440}
          close={close}
          footer={
            <div className="project-dialog-footer">
              <Button onClick={close}>{COPY.app.cancel}</Button>
              <Button primary icon="download" onClick={() => saveFile(form.name)}>{COPY.project.download}</Button>
            </div>
          }
        >
          <label className="project-field">{COPY.project.filename}<Input
              aria-label={COPY.project.filenameInput}
              value={form.name}
              aria-invalid={!!error}
              maxLength={200}
              autoFocus
              onChange={(e) => { changeForm({ ...form, name: e.target.value }); clearError(); }}
              onKeyDown={e => submitNameOnEnter(e, () => saveFile(form.name))}
            />
          </label>
          <p className="muted">{COPY.project.downloadHint}</p>
          {error && <p className="field-error" role="alert">{error}</p>}
        </Modal>
      )}
      </MotionPresence>
      <MotionPresence>
      {(form?.kind === "new" || form?.kind === "rename") && (
        <Modal
          title={form.kind === "new" ? COPY.project.newProject : COPY.project.rename}
          width={420}
          close={close}
          footer={
            <div className="project-dialog-footer">
              {form.kind === "new" && <Button className="footer-start" onClick={() => saveName(form, true)}>{COPY.guide.sample}</Button>}
              <Button onClick={close}>{COPY.app.cancel}</Button>
              <Button
                primary
                onClick={() => saveName(form)}
              >
                {form.kind === "new" ? COPY.project.createProject : COPY.project.saveName}
              </Button>
            </div>
          }
        >
          <label className="project-field">{COPY.project.name}<Input
              aria-label={COPY.project.name}
              value={form.name}
              aria-invalid={!!error}
              maxLength={200}
              autoFocus
              onKeyDown={e => submitNameOnEnter(e, () => saveName(form))}
              onChange={(e) => { changeForm({ ...form, name: e.target.value }); clearError(); }}
            />
          </label>
          {form.kind === "new" && <label className="project-field new-project-spec">{COPY.spec.title}<SelectField aria-label={COPY.project.newProjectSpec} value={form.preset} onValueChange={preset => changeForm({ ...form, preset })}>
              <option value="">{COPY.project.defaultSpec}</option>
              {presets.map(spec => <option key={spec.Name} value={spec.Name}>{COPY.spec.dimensions(spec.Name, spec.WidthMm, spec.HeightMm)}</option>)}
            </SelectField>
          </label>}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
      </MotionPresence>
      <MotionPresence>
      {deleteTarget && (
        <Modal
          title={COPY.project.delete}
          width={420}
          close={cancelDelete}
          footer={
            <div className="explicit-modal-footer">
              <Button onClick={cancelDelete}>{COPY.app.cancel}</Button>
              <Button
                variant="destructive"
                onClick={() => confirmDelete(deleteTarget.id)}
              >{COPY.project.confirmDelete}</Button>
            </div>
          }
        >
          <p>{COPY.project.deletePrompt(deleteTarget.name)}</p>
        </Modal>
      )}
      </MotionPresence>
    </>
  );
}
