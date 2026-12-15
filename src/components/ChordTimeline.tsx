import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { chordPreviewNotes, previewChord, previewNotes } from '../controller/preview';
import {
  CHORD_LENGTHS,
  BAR_OPTIONS,
  CHORD_SETS,
  EIGHTHS_PER_BAR,
  MAX_BARS,
  NOTE_NAMES,
  chordFamily,
  chordName,
  type ChordBlock,
  type InstrumentTrack,
} from '../model';
import { Select } from './EditorParts';
import './ChordTimeline.css';

interface Props {
  track: InstrumentTrack;
  onChange: (changes: Partial<InstrumentTrack>) => void;
  /** Playhead: bar (counted up to MAX_BARS; this track uses it modulo its own length) and sixteenth step, or null when stopped. */
  playBar: number | null;
  playStep: number | null;
}

/** Chord name for people: Strudel writes a major 7th as ^7, musicians read maj7. */
const chordLabel = (track: InstrumentTrack, degree: number) => chordName(track, degree).replace('^7', 'maj7');

const blockAt = (chords: ChordBlock[], e: number) => chords.find((c) => e >= c.start && e < c.start + c.len);
/** Longest a chord starting at `start` can be without running into the next chord or past the end of the loop. */
const maxLen = (chords: ChordBlock[], start: number, total: number, except?: ChordBlock) =>
  chords.filter((c) => c !== except && c.start > start).reduce((m, c) => Math.min(m, c.start), total) - start;

/** Chords view: pick a chord that fits the key, then click or drag on the track's timeline (smallest step: an eighth). */
export default function ChordTimeline({ track, onChange, playBar, playStep }: Props) {
  const set = CHORD_SETS[chordFamily(track.scale)];
  const [armed, setArmed] = useState(0);
  const [selStart, setSelStart] = useState<number | null>(null);
  const [newLen, setNewLen] = useState(4);
  const lane = useRef<HTMLDivElement>(null);
  const latest = useRef(track);
  latest.current = track;
  const drag = useRef<{ start: number } | null>(null);

  const chords = track.chords;
  const total = track.bars * EIGHTHS_PER_BAR;
  const selected = selStart == null ? undefined : chords.find((c) => c.start === selStart);
  const setChords = (next: ChordBlock[]) => onChange({ chords: [...next].sort((a, b) => a.start - b.start) });
  const bar = playBar == null ? null : playBar % track.bars;
  const playEighth = bar == null || playStep == null ? null : bar * EIGHTHS_PER_BAR + Math.floor(playStep / 2);

  const place = (start: number): ChordBlock | null => {
    if (blockAt(chords, start)) return null;
    const block = { degree: armed, start, len: Math.max(1, Math.min(newLen, maxLen(chords, start, total))) };
    setChords([...chords, block]);
    setSelStart(start);
    previewChord(track, armed);
    return block;
  };
  const remove = () => {
    if (!selected) return;
    setChords(chords.filter((c) => c !== selected));
    setSelStart(null);
  };

  // Dragging: extend a new chord, or resize one by its right edge.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!drag.current || !lane.current) return;
      const r = lane.current.getBoundingClientRect();
      const end = latest.current.bars * EIGHTHS_PER_BAR;
      const pos = Math.max(0, Math.min(end - 1, Math.floor(((e.clientX - r.left) / r.width) * end)));
      const cs = latest.current.chords;
      const block = cs.find((c) => c.start === drag.current!.start);
      if (!block) return;
      const len = Math.max(1, Math.min(pos - block.start + 1, maxLen(cs, block.start, end, block)));
      if (len !== block.len) onChange({ chords: cs.map((c) => (c === block ? { ...c, len } : c)) });
    };
    const up = () => (drag.current = null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [onChange]);

  // Delete / Backspace removes the selected chord.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || selStart == null) return;
      if (
        !(e.target as HTMLElement).closest?.('.chords-view') ||
        (e.target as HTMLElement).closest?.('input, select, textarea, [role="dialog"]')
      )
        return;
      e.preventDefault();
      onChange({ chords: latest.current.chords.filter((c) => c.start !== selStart) });
      setSelStart(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [selStart, onChange]);

  return (
    <div className="chords-view">
      <span className="label">
        {selected
          ? `1 · Pick a chord to replace the selected ${chordLabel(track, selected.degree)}`
          : `1 · Pick a chord · they all fit ${NOTE_NAMES[track.root]} ${chordFamily(track.scale)}`}
      </span>
      <div className="pads" role="group" aria-label="Chords in this key">
        {set.iv.map((_, d) => (
          <button
            key={d}
            type="button"
            className="pad"
            aria-pressed={d === armed}
            aria-label={selected ? `Change selected chord to ${chordLabel(track, d)}` : `Use ${chordLabel(track, d)}`}
            onClick={() => {
              setArmed(d);
              if (selected) setChords(chords.map((c) => (c === selected ? { ...c, degree: d } : c)));
              previewNotes(track, chordPreviewNotes(track, d), 0.8);
            }}
          >
            <b>{chordLabel(track, d)}</b>
            <i>{set.roman[d]}</i>
          </button>
        ))}
      </div>
      <div className="chord-tools">
        <Select
          label="Chord type"
          value={track.sevenths ? 1 : 0}
          options={[
            [0, 'Triads'],
            [1, '7th chords'],
          ]}
          onChange={(v) => onChange({ sevenths: v === 1 })}
        />
        <Select label="New chord length" value={newLen} options={CHORD_LENGTHS} onChange={setNewLen} />
        {selected && (
          <button type="button" className="btn" onClick={remove}>
            Remove {chordLabel(track, selected.degree)}
          </button>
        )}
      </div>
      <span className="label">
        2 · Click or drag on the timeline to place it · drag a chord&apos;s right edge to make it longer · smallest step
        is an eighth note
      </span>
      <div className="lane-scroll" style={{ '--eighths': total } as CSSProperties}>
        <div className="lane-ruler" aria-hidden="true">
          {Array.from({ length: track.bars }, (_, b) => (
            <span
              key={b}
              style={{ gridColumn: `${b * EIGHTHS_PER_BAR + 1} / span ${EIGHTHS_PER_BAR}` }}
              className={b === bar ? 'playing' : undefined}
            >
              Bar {b + 1}
            </span>
          ))}
        </div>
        <div className="lane" ref={lane} role="group" aria-label="Chord timeline">
          {Array.from({ length: total }, (_, e) => (
            <button
              key={e}
              type="button"
              className={[
                'lane-cell',
                e % EIGHTHS_PER_BAR === 0 && 'barline',
                Math.floor(e / 2) % 2 === 1 && 'alt',
                e === playEighth && 'playing',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{ gridColumn: e + 1 }}
              aria-label={`Add ${chordLabel(track, armed)} at bar ${Math.floor(e / EIGHTHS_PER_BAR) + 1}, eighth ${(e % EIGHTHS_PER_BAR) + 1}`}
              onPointerDown={(ev) => {
                ev.preventDefault();
                const b = place(e);
                if (b) drag.current = { start: b.start };
              }}
              onClick={(ev) => ev.detail === 0 && place(e)} // keyboard
            />
          ))}
          {chords.map((c) => {
            const playing = playEighth != null && playEighth >= c.start && playEighth < c.start + c.len;
            return (
              <button
                key={c.start}
                type="button"
                className={['chord-block', c.start === selStart && 'selected', playing && 'playing']
                  .filter(Boolean)
                  .join(' ')}
                style={{ gridColumn: `${c.start + 1} / span ${c.len}` }}
                aria-pressed={c.start === selStart}
                aria-label={`${chordLabel(track, c.degree)} for ${c.len} eighth${c.len > 1 ? 's' : ''}, bar ${Math.floor(c.start / EIGHTHS_PER_BAR) + 1}`}
                onPointerDown={(ev) => {
                  if ((ev.target as HTMLElement).dataset.handle) {
                    ev.preventDefault();
                    drag.current = { start: c.start };
                  }
                  setSelStart(c.start);
                }}
                onClick={() => {
                  setSelStart(c.start);
                  previewChord(track, c.degree);
                }}
              >
                <b>{chordLabel(track, c.degree)}</b>
                <i>{set.roman[c.degree]}</i>
                <span className="chord-handle" data-handle="1" title="Drag to change length" />
              </button>
            );
          })}
        </div>
      </div>
      <div className="presets">
        <span className="hint">Or start from a progression:</span>
        {set.presets.map(([name, list]) => (
          <button
            key={name}
            type="button"
            className="chip"
            onClick={() => {
              let at = 0;
              const next = list.map(([degree, len]) => ({ degree, start: (at += len) - len, len }));
              // A progression longer than the loop makes the loop longer (to the next allowed length).
              const needed = Math.ceil(at / EIGHTHS_PER_BAR);
              const bars = BAR_OPTIONS.find((b) => b >= Math.max(needed, track.bars)) ?? MAX_BARS;
              onChange({ chords: next, ...(bars !== track.bars && { bars }) });
              setSelStart(null);
            }}
          >
            {name} <code>{list.map(([d]) => set.roman[d]).join(' ')}</code>
          </button>
        ))}
        <button
          type="button"
          className="chip"
          onClick={() => {
            setChords([]);
            setSelStart(null);
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
