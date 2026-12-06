import { COPY } from "@/config/copy";
import { validateProject, validateSpec, type CardSpec, type Entry, type Workspace } from "@/lib/domain/model";
import { userMessage } from "@/lib/user-error";

type Areas = { projects: Entry[]; presets: CardSpec[]; workspace: Workspace[] };
const areas = ["projects", "presets", "workspace"] as const;

export function createStudioAutosave(initial: Areas, write: (area: keyof Areas, json: string) => Promise<void>,
  report: (saving: boolean, error: string) => void) {
  let current = initial;
  const saved = { ...initial };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue = Promise.resolve();
  let writing = false;
  let blocked = false;
  let saveError = "";

  function dirty() {
    return writing || areas.some(area => current[area] !== saved[area]);
  }

  async function flush(snapshot: Areas) {
    if (blocked || snapshot !== current) return;
    const changed = areas.filter(area => snapshot[area] !== saved[area]);
    let payload;
    try {
      if (changed.includes("projects")) snapshot.projects.forEach(entry => validateProject(entry.Project));
      if (changed.includes("presets")) snapshot.presets.forEach(validateSpec);
      payload = changed.map(area => ({ area, json: JSON.stringify(snapshot[area]) }));
    } catch (error) {
      saveError = COPY.storage.unsaved(userMessage(error));
      report(false, saveError);
      return;
    }

    writing = true;
    try {
      for (const { area, json } of payload) {
        await write(area, json);
        Object.assign(saved, { [area]: snapshot[area] });
      }
    } catch (error) {
      blocked = true;
      saveError = userMessage(error, COPY.storage.saveFailed);
      report(false, saveError);
      return;
    } finally {
      writing = false;
    }
    const pending = dirty();
    if (!pending) saveError = "";
    report(pending, saveError);
  }

  function cancelTimer() {
    clearTimeout(timer);
  }
  function schedule(next: Areas) {
    cancelTimer();
    current = next;
    if (blocked) return;
    const pending = dirty();
    if (!pending) saveError = "";
    report(pending, saveError);
    if (pending) timer = setTimeout(() => {
      queue = queue.then(() => flush(next));
    }, 250);
  }
  return { dirty, schedule, cancelTimer, retry() { blocked = false; schedule(current); } };
}
