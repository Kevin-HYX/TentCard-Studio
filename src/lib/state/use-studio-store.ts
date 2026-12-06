'use client';
import { UserError, userMessage } from "@/lib/user-error";
import { COPY } from "@/config/copy";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createStorage } from './studio-storage';
import { CardSpec, Entry, Workspace, parseWorkspace, parseProject, parseSpec } from '@/lib/domain/model';
import { createStudioAutosave } from "./studio-autosave";
export function useStudioStore() {
  const [entries, setEntries] = useState<Entry[]>([]), [presets, setPresets] = useState<CardSpec[]>([]), [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [ready, setReady] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState(''), [saving, setSaving] = useState(false);
  const autosave = useRef<ReturnType<typeof createStudioAutosave> | null>(null);
  const startupStarted = useRef(false);
  const load = useCallback(async () => {
    setLoading(true); setError(''); setReady(false);
    try {
      const storage = createStorage(indexedDB, { getItem: (key: string) => localStorage.getItem(key) });
      const [a, b, c] = await Promise.all(['projects', 'presets', 'workspace'].map(area => storage.read(area)));
      const parse = (json: string | null) => { const items = json === null ? [] : JSON.parse(json); if (!Array.isArray(items)) throw new UserError(COPY.storage.invalidBrowserData); return items; };
      const projects = parse(a.json).map((e: Entry) => { if (!e || typeof e.Id !== 'string' || !e.Id || !Number.isFinite(Date.parse(e.SavedAt))) throw new UserError(COPY.storage.damagedProjects); return { ...e, Project: parseProject(e.Project) }; });
      if (projects.length > 50 || new Set(projects.map(e => e.Id)).size !== projects.length) throw new UserError(COPY.storage.invalidProjects);
      const specs = parse(b.json).map(parseSpec);
      if (specs.length > 100 || new Set(specs.map(s => s.Name.toLowerCase())).size !== specs.length) throw new UserError(COPY.storage.invalidPresets);
      const views = parse(c.json).map(parseWorkspace);
      if (views.length > 50 || new Set(views.map(w => w.Name)).size !== views.length || views.filter(w => w.IsCurrent).length > 1) throw new UserError(COPY.storage.invalidWorkspace);
      setEntries(projects); setPresets(specs); setWorkspaces(views);
      for (const [area, values, migrated] of [['projects', projects, a.needsMigration], ['presets', specs, b.needsMigration], ['workspace', views, c.needsMigration]] as const) {
        if (migrated) await storage.write(area, JSON.stringify(values));
      }
      autosave.current = createStudioAutosave({ projects, presets: specs, workspace: views }, storage.write, (pending, message) => {
        setSaving(pending);
        setError(message);
      });
      setReady(true);
    } catch (e) { setError(userMessage(e, COPY.storage.loadFailed)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (!startupStarted.current) { startupStarted.current = true; void load(); } }, [load]);
  useLayoutEffect(() => {
    if (!ready) return;
    const saver = autosave.current!;
    saver.schedule({ projects: entries, presets, workspace: workspaces });
    return saver.cancelTimer;
  }, [ready, entries, presets, workspaces]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (autosave.current?.dirty()) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  return { entries, setEntries, presets, setPresets, workspaces, setWorkspaces, ready, loading, error, saving, load, retrySave: () => autosave.current!.retry() };
}
