import { useState, type ReactNode } from 'react';
import type { TrackChanges } from '../controller/useProject';
import { BAR_OPTIONS, STEPS_PER_BAR, STEPS_PER_BEAT, resizeLosesContent, resizeTrack, type Track } from '../model';

/**
 * Wrap step cells into one group per beat. Every group is the same width and the gap sits between
 * groups, so every step is exactly the same size.
 */
export function BeatGroups({ children }: { children: ReactNode[] }) {
  const groups: ReactNode[] = [];
  for (let i = 0; i < children.length; i += STEPS_PER_BEAT) {
    groups.push(
      <div key={i} className="beat-group">
        {children.slice(i, i + STEPS_PER_BEAT)}
      </div>,
    );
  }
  return <>{groups}</>;
}

/** Beat labels and every sixteenth step, aligned to the pads. */
export function Ruler({ playStep }: { playStep: number | null }) {
  return (
    <div className="step-rulers" aria-hidden="true">
      <div className="beat-labels">
        {[1, 2, 3, 4].map((n) => (
          <span key={n}>Beat {n}</span>
        ))}
      </div>
      <div className="ruler" aria-hidden="true">
        <BeatGroups>
          {Array.from({ length: STEPS_PER_BAR }, (_, i) => (
            <span key={i} className={i === playStep ? 'playing' : undefined}>
              {i + 1}
            </span>
          ))}
        </BeatGroups>
      </div>
    </div>
  );
}

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

/** − value + control. */
export function Stepper({ label, value, min, max, onChange }: StepperProps) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`${label} down`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        −
      </button>
      <output>{value}</output>
      <button type="button" aria-label={`${label} up`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

interface SelectProps<T extends string | number> {
  label: string;
  value: T;
  options: Array<[T, string]>;
  onChange: (value: T) => void;
}

/** A labelled dropdown. */
export function Select<T extends string | number>({ label, value, options, onChange }: SelectProps<T>) {
  return (
    <label>
      {label}{' '}
      <select
        value={value}
        onChange={(e) => {
          const raw = e.target.value;
          onChange((typeof value === 'number' ? Number(raw) : raw) as T);
        }}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

const barsLabel = (n: number) => `${n} bar${n > 1 ? 's' : ''}`;

/**
 * The track's loop length. Longer repeats what is there; shorter asks first if it would delete anything.
 */
export function LoopLength({ track, onChange }: { track: Track; onChange: (changes: TrackChanges) => void }) {
  const [pending, setPending] = useState<number | null>(null);
  const apply = (bars: number) => {
    onChange(resizeTrack(track, bars));
    setPending(null);
  };
  return (
    <div className="loop-length">
      <span
        className="loop-hint"
        title="Lengthening repeats your existing pattern into the new bars. Shortening asks first if music would be trimmed."
      >
        Pattern repeats
      </span>
      <Select
        label="Loop length"
        value={track.bars}
        options={BAR_OPTIONS.map((n) => [n, barsLabel(n)])}
        onChange={(bars) => (resizeLosesContent(track, bars) ? setPending(bars) : apply(bars))}
      />
      {pending != null && (
        <span className="confirm" role="group" aria-label="Confirm shorter loop">
          Shortening to {barsLabel(pending)} deletes what is in bar{track.bars - pending > 1 ? 's' : ''} {pending + 1}
          {track.bars - pending > 1 ? `–${track.bars}` : ''}.
          <button type="button" className="btn danger" onClick={() => apply(pending)}>
            Shorten
          </button>
          <button type="button" className="btn" onClick={() => setPending(null)}>
            Cancel
          </button>
        </span>
      )}
    </div>
  );
}

interface BarTabsProps {
  bars: number;
  /** The bar being edited (0-based). */
  view: number;
  onView: (bar: number) => void;
  /** The bar of this track that is playing, or null. */
  playBar: number | null;
  /** Copy the bar being edited into every other bar. */
  onCopy: () => void;
}

/** Which bar of a longer loop the grid shows: one tab per bar, the playing bar marked. */
export function BarTabs({ bars, view, onView, playBar, onCopy }: BarTabsProps) {
  return (
    <div className="bar-tabs">
      <span className="editing-bar">
        Editing bar <b>{view + 1}</b> of {bars}
      </span>
      {bars > 1 && (
        <>
          <div className="seg" role="group" aria-label="Bar to edit">
            {Array.from({ length: bars }, (_, b) => (
              <button
                key={b}
                type="button"
                aria-pressed={b === view}
                className={b === playBar ? 'playing' : undefined}
                onClick={() => onView(b)}
              >
                Bar {b + 1}
              </button>
            ))}
          </div>
          <button type="button" className="btn" onClick={onCopy} title="Replace every other bar with this one">
            Copy bar {view + 1} to all bars
          </button>
        </>
      )}
    </div>
  );
}
