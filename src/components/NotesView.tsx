import { useEffect, useRef, useState } from 'react';
import { previewNotes } from '../controller/preview';
import {
  NOTE_LENGTHS,
  STEPS_PER_BAR,
  TYPING_KEYS,
  inScale,
  isBlackKey,
  midiToName,
  scaleRows,
  type InstrumentTrack,
  type Note,
} from '../model';
import { BarTabs, BeatGroups, Select } from './EditorParts';
import { cellClass, visibleStep } from './cellClass';
import './NotesView.css';

interface Props {
  track: InstrumentTrack;
  onChange: (changes: Partial<InstrumentTrack>) => void;
  playStep: number | null;
  /** Playhead bar, counted up to MAX_BARS (this track uses it modulo its length), or null. */
  playBar: number | null;
}

const noteAt = (notes: Note[], midi: number, step: number) =>
  notes.find((n) => n.midi === midi && step >= n.step && step < n.step + n.len);
/** Longest a note can be without running into the next note on the same row or past the end of its bar. */
const maxLen = (notes: Note[], midi: number, step: number, except?: Note) => {
  const barEnd = (Math.floor(step / STEPS_PER_BAR) + 1) * STEPS_PER_BAR;
  return (
    notes
      .filter((n) => n !== except && n.midi === midi && n.step > step)
      .reduce((m, n) => Math.min(m, n.step), barEnd) - step
  );
};
const TYPING_LABEL: Record<number, string> = Object.fromEntries(
  Object.entries(TYPING_KEYS).map(([k, v]) => [v, k.toUpperCase()]),
);

/**
 * Notes view: a piano roll (click to add, drag right to hold longer) and a playable keyboard that can record into it.
 * Longer loops are edited one bar at a time; steps in the model count from the start of the loop.
 */
export default function NotesView({ track, onChange, playStep, playBar }: Props) {
  const [noteLen, setNoteLen] = useState(2);
  const [recording, setRecording] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [down, setDown] = useState<number | null>(null);
  const latest = useRef(track);
  latest.current = track;
  const drag = useRef<{ midi: number; step: number } | null>(null);
  const [tab, setTab] = useState(0);
  const view = Math.min(tab, track.bars - 1);
  const off = view * STEPS_PER_BAR;
  const loopSteps = track.bars * STEPS_PER_BAR;
  const writeAt = cursor % loopSteps;
  const bar = playBar == null ? null : playBar % track.bars;
  const step = visibleStep(playStep, bar, view);

  // While recording, show the bar the cursor is in.
  useEffect(() => {
    if (recording) setTab(Math.floor(cursor / STEPS_PER_BAR));
  }, [recording, cursor]);

  /** Replace every other bar with the notes of the bar on screen. */
  const copyBar = () => {
    const here = track.notes.filter((n) => n.step >= off && n.step < off + STEPS_PER_BAR);
    onChange({
      notes: Array.from({ length: track.bars }, (_, b) =>
        here.map((n) => ({ ...n, step: n.step - off + b * STEPS_PER_BAR })),
      ).flat(),
    });
  };

  const rows = scaleRows(track.root, track.scale, track.octave);
  const hidden = track.notes.filter((n) => !rows.includes(n.midi)).length;
  const kbStart = (track.octave + 1) * 12;

  const addNote = (notes: Note[], midi: number, step: number): Note[] =>
    noteAt(notes, midi, step)
      ? notes
      : [...notes, { midi, step, len: Math.max(1, Math.min(noteLen, maxLen(notes, midi, step))) }];

  const toggle = (midi: number, step: number) => {
    const hit = noteAt(track.notes, midi, step);
    if (hit) onChange({ notes: track.notes.filter((n) => n !== hit) });
    else {
      onChange({ notes: addNote(track.notes, midi, step) });
      previewNotes(track, [midi], 0.4);
    }
  };

  /** Play a key; when recording, also write it at the cursor and move on (Shift = stack a chord). */
  const playKey = (midi: number, stack: boolean) => {
    previewNotes(latest.current, [midi], 0.5);
    setDown(midi);
    setTimeout(() => setDown((d) => (d === midi ? null : d)), 160);
    if (!recording) return;
    onChange({ notes: addNote(latest.current.notes, midi, writeAt) });
    if (!stack) setCursor((c) => (c + noteLen) % loopSteps);
  };

  // Drag right on a new note to hold it longer.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!drag.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-step]');
      if (!el) return;
      const notes = latest.current.notes;
      const note = notes.find((n) => n.midi === drag.current!.midi && n.step === drag.current!.step);
      if (!note) return;
      const len = Math.max(
        1,
        Math.min(Number(el.dataset.step) - note.step + 1, maxLen(notes, note.midi, note.step, note)),
      );
      if (len !== note.len) onChange({ notes: notes.map((n) => (n === note ? { ...n, len } : n)) });
    };
    const up = () => (drag.current = null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [onChange]);

  // Musical typing: A S D F... play white keys, W E T Y U black keys, Z / X change octave.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (
        (e.target as HTMLElement).closest?.(
          'input, select, textarea, [role="dialog"], [contenteditable="true"], [data-no-musical-typing]',
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'x') {
        onChange({ octave: Math.max(0, Math.min(6, latest.current.octave + (k === 'z' ? -1 : 1))) });
        return;
      }
      if (!(k in TYPING_KEYS)) return;
      e.preventDefault();
      playKey((latest.current.octave + 1) * 12 + TYPING_KEYS[k], e.shiftKey);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const whites: number[] = [];
  const blacks: number[] = [];
  for (let m = kbStart; m <= kbStart + 24; m++) (isBlackKey(m) ? blacks : whites).push(m);
  const w = 100 / whites.length;
  const keyLabel = (m: number) =>
    TYPING_LABEL[m - kbStart] ? <kbd>{TYPING_LABEL[m - kbStart]}</kbd> : <small className="mouse-key">click</small>;
  const cursorCls = (i: number) => (recording && off + i === writeAt ? 'cursor' : '');

  return (
    <div className="notes-view">
      <BarTabs bars={track.bars} view={view} onView={setTab} playBar={bar} onCopy={copyBar} />
      {hidden > 0 && (
        <p className="hint">
          {hidden} note{hidden > 1 ? 's are' : ' is'} outside this key, scale or octave. They still play. Switch back to
          see them.
        </p>
      )}
      <div className="grid-scroll roll">
        <div className="grid">
          <div className="grid-row">
            <span />
            <div className="ruler">
              <BeatGroups>
                {Array.from({ length: STEPS_PER_BAR }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={[i === step && 'playing', cursorCls(i)].filter(Boolean).join(' ') || undefined}
                    aria-label={`Record from step ${i + 1}`}
                    title="Record from here"
                    onClick={() => {
                      setCursor(off + i);
                      setRecording(true);
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </BeatGroups>
            </div>
          </div>
          {rows.map((midi) => {
            const name = midiToName(midi);
            return (
              <div
                key={midi}
                className={['grid-row', isBlackKey(midi) ? 'black' : 'white', midi % 12 === track.root && 'root']
                  .filter(Boolean)
                  .join(' ')}
              >
                <span className="key-label">{name}</span>
                <div className="cells" role="group" aria-label={`${name} steps`}>
                  <BeatGroups>
                    {Array.from({ length: STEPS_PER_BAR }, (_, i) => {
                      const at = off + i;
                      const n = noteAt(track.notes, midi, at);
                      const head = n?.step === at;
                      return (
                        <button
                          key={i}
                          type="button"
                          data-step={at}
                          className={cellClass(
                            !!n,
                            i,
                            step,
                            [n && !head && 'tail', cursorCls(i)].filter(Boolean).join(' '),
                          )}
                          aria-pressed={!!n}
                          aria-label={`${name} step ${i + 1}${n ? (head ? `, ${n.len} step${n.len > 1 ? 's' : ''} long` : ', held') : ''}`}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            const wasEmpty = !n;
                            toggle(midi, at);
                            if (wasEmpty) drag.current = { midi, step: at };
                          }}
                          onClick={(e) => e.detail === 0 && toggle(midi, at)} // keyboard
                        />
                      );
                    })}
                  </BeatGroups>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="kb-bar">
        <button
          type="button"
          className="btn rec"
          aria-pressed={recording}
          title="Write the keys you play into the pattern"
          onClick={() => setRecording(!recording)}
        >
          {recording ? '● Recording into pattern' : '● Record into pattern'}
        </button>
        <Select label="Note length" value={noteLen} options={NOTE_LENGTHS} onChange={setNoteLen} />
        <button type="button" className="btn" onClick={() => onChange({ notes: [] })}>
          Clear notes
        </button>
      </div>
      <p className="hint">
        {recording
          ? `Each key you play is written at ${track.bars > 1 ? `bar ${Math.floor(cursor / STEPS_PER_BAR) + 1}, ` : ''}step ${(cursor % STEPS_PER_BAR) + 1} and the cursor moves on. Hold Shift to stack a chord. `
          : 'Keys only play sounds. Turn on Record to write them into the pattern. '}
        Letters are computer-key shortcuts; keys marked “click” use mouse or touch. Your computer keyboard plays notes
        too: A S D F G H J K for white keys, W E T Y U for black keys, Z and X to change octave.
      </p>
      <div className="kb-scroll">
        <div className="kb" role="group" aria-label="Keyboard">
          {whites.map((m) => (
            <button
              key={m}
              type="button"
              className={['wk', inScale(m, track.root, track.scale) && 'in-scale', down === m && 'down']
                .filter(Boolean)
                .join(' ')}
              aria-label={`Play ${midiToName(m)}`}
              onClick={(e) => playKey(m, e.shiftKey)}
            >
              {keyLabel(m)}
              <span className="pitch">{midiToName(m)}</span>
            </button>
          ))}
          {blacks.map((m) => (
            <button
              key={m}
              type="button"
              className={['bk', inScale(m, track.root, track.scale) && 'in-scale', down === m && 'down']
                .filter(Boolean)
                .join(' ')}
              style={{ left: `${whites.filter((x) => x < m).length * w - w * 0.32}%`, width: `${w * 0.64}%` }}
              aria-label={`Play ${midiToName(m)}`}
              onClick={(e) => playKey(m, e.shiftKey)}
            >
              {keyLabel(m)}
              <span className="pitch">{midiToName(m)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
