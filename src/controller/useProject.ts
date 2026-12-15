import { useEffect, useMemo, useState } from 'react';
import {
  addToSection,
  createProject,
  duplicateTrack,
  moveTrack,
  programLines,
  readDraft,
  removeTrackFromSong,
  writeDraft,
  type Project,
  type Track,
} from '../model';

export type TrackChanges = Partial<Track> | Record<string, unknown>;
type Change = Project | ((p: Project) => Project);
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** One composition source of truth. History and persistence never store executable code. */
export function useProject(initial?: Project, persist = false) {
  const [boot] = useState(() => {
    if (initial) return { project: initial, savedAt: null, error: null };
    try {
      const draft = persist ? readDraft(localStorage) : null;
      return { project: draft?.project ?? createProject(), savedAt: draft?.savedAt ?? null, error: null };
    } catch (e) {
      return {
        project: createProject(),
        savedAt: null,
        error:
          'Could not recover the saved draft. It has not been overwritten. Save draft will replace it. ' + errorText(e),
      };
    }
  });
  const [history, setHistory] = useState<{ past: Project[]; present: Project; future: Project[] }>({
    past: [],
    present: boot.project,
    future: [],
  });
  const project = history.present;
  const [savedJSON, setSavedJSON] = useState(() => JSON.stringify(boot.project));
  const [savedAt, setSavedAt] = useState<string | null>(boot.savedAt);
  const [storageError, setStorageError] = useState<string | null>(boot.error);
  const [recoveryBlocked, setRecoveryBlocked] = useState(!!boot.error);
  const snapshot = JSON.stringify(project);
  const dirty = snapshot !== savedJSON;
  const lines = useMemo(() => programLines(project), [project]);
  const code = useMemo(() => lines.map((l) => l.text).join('\n'), [lines]);
  const setProject = (change: Change) =>
    setHistory((h) => {
      const next = typeof change === 'function' ? change(h.present) : change;
      if (next === h.present || JSON.stringify(next) === JSON.stringify(h.present)) return h;
      return { past: [...h.past.slice(-49), h.present], present: next, future: [] };
    });
  const save = () => {
    try {
      const at = writeDraft(localStorage, project);
      setSavedJSON(snapshot);
      setSavedAt(at);
      setStorageError(null);
      setRecoveryBlocked(false);
      return true;
    } catch (e) {
      setStorageError('Draft could not be saved. Your edits are still here; export JSON as a backup. ' + errorText(e));
      return false;
    }
  };
  useEffect(() => {
    if (!persist || !dirty || recoveryBlocked) return;
    const timer = setTimeout(save, 600);
    return () => clearTimeout(timer);
    // The snapshot captures every persisted value; saving also updates dirty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, dirty, persist, recoveryBlocked]);
  useEffect(() => {
    if (!persist || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [persist, dirty]);

  const addTrack = (track: Track, sectionId?: string) =>
    setProject((p) => {
      const added = { ...p, tracks: [...p.tracks, track] };
      const section = sectionId ?? p.arrangement[0];
      return section ? addToSection(added, section, track.id) : added;
    });
  const updateTrack = (id: string, changes: TrackChanges) =>
    setProject((p) => ({
      ...p,
      tracks: p.tracks.map((t) => (t.id === id ? ({ ...t, ...changes } as Track) : t)),
    }));
  const removeTrack = (id: string) =>
    setProject((p) => removeTrackFromSong({ ...p, tracks: p.tracks.filter((t) => t.id !== id) }, id));
  const undo = () =>
    setHistory((h) =>
      h.past.length
        ? {
            past: h.past.slice(0, -1),
            present: h.past.at(-1)!,
            future: [h.present, ...h.future],
          }
        : h,
    );
  const redo = () =>
    setHistory((h) =>
      h.future.length
        ? {
            past: [...h.past, h.present],
            present: h.future[0],
            future: h.future.slice(1),
          }
        : h,
    );
  return {
    project,
    setProject,
    lines,
    code,
    addTrack,
    updateTrack,
    removeTrack,
    updateSong: setProject,
    setBpm: (bpm: number) => setProject((p) => ({ ...p, bpm })),
    clearTracks: () => setProject((p) => ({ ...createProject(), name: p.name, bpm: p.bpm })),
    duplicate: (id: string) => setProject((p) => duplicateTrack(p, id)),
    move: (id: string, by: -1 | 1) => setProject((p) => moveTrack(p, id, by)),
    undo,
    redo,
    canUndo: !!history.past.length,
    canRedo: !!history.future.length,
    save,
    savedAt,
    dirty,
    storageError,
  };
}
