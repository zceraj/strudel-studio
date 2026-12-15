import type { CSSProperties } from 'react';
import { CHORD_RANGES, CHORD_STYLES, INSTRUMENTS, NOTE_NAMES, SCALES, type InstrumentTrack } from '../model';
import ChordTimeline from './ChordTimeline';
import { Select, Stepper } from './EditorParts';
import NotesView from './NotesView';

interface Props {
  track: InstrumentTrack;
  onChange: (changes: Partial<InstrumentTrack>) => void;
  playStep: number | null;
  playBar: number | null;
}

/** Pitched instruments: a Chords | Notes toggle, the controls that fit the instrument, then the chosen view. */
export default function InstrumentEditor({ track, onChange, playStep, playBar }: Props) {
  const inst = INSTRUMENTS[track.instrument];
  const chords = track.mode === 'chords';

  return (
    <>
      <div className="editor-top">
        <div className="seg" role="group" aria-label="Editing view">
          <button type="button" aria-pressed={chords} onClick={() => onChange({ mode: 'chords' })}>
            Chords
          </button>
          <button type="button" aria-pressed={!chords} onClick={() => onChange({ mode: 'notes' })}>
            Notes
          </button>
        </div>
        <p className="hint">
          {chords
            ? 'Place chords on the timeline. Every chord here fits the key.'
            : 'Play the keyboard or draw on the grid. Drag right to hold a note longer.'}
        </p>
      </div>
      <div className="smart-controls" aria-label="Instrument controls">
        <Select
          label="Key"
          value={track.root}
          options={NOTE_NAMES.map((n, i) => [i, n])}
          onChange={(root) => onChange({ root })}
        />
        <Select
          label="Scale"
          value={track.scale}
          options={Object.entries(SCALES).map(([k, s]) => [k, s.label])}
          onChange={(scale) => onChange({ scale })}
        />
        {chords ? (
          <>
            <Select
              label="Play style"
              value={track.style}
              options={Object.entries(CHORD_STYLES).map(([k, s]) => [k, s.label])}
              onChange={(style) => onChange({ style })}
            />
            <Select
              label="Range"
              value={track.range}
              options={CHORD_RANGES}
              onChange={(range) => onChange({ range })}
            />
          </>
        ) : (
          <span className="control">
            Octave{' '}
            <Stepper label="Octave" value={track.octave} min={0} max={6} onChange={(octave) => onChange({ octave })} />
          </span>
        )}
        {inst.tones && (
          <Select
            label="Tone"
            value={track.tone}
            options={inst.tones.map((n, i) => [i, n])}
            onChange={(tone) => onChange({ tone })}
          />
        )}
        {inst.synth && (
          <div className="synth-effects" role="group" aria-label="Synth sound">
            {(
              [
                ['fm', 'Grit (FM)', 'Adds a buzzy, metallic edge'],
                ['vibrato', 'Wobble (vibrato)', 'Changes the speed of the pitch wobble'],
              ] as const
            ).map(([field, label, explanation]) => (
              <label className="synth-knob" key={field}>
                <span
                  className="dial-face"
                  aria-hidden="true"
                  style={{ '--angle': (track[field] / 8) * 270 - 135 + 'deg' } as CSSProperties}
                >
                  <i />
                </span>
                <span className="knob-copy">
                  <b>{label}</b>
                  <output>{track[field].toFixed(1)}</output>
                  <small>{explanation}</small>
                  <input
                    aria-label={label}
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    value={track[field]}
                    title={explanation}
                    onChange={(e) => onChange({ [field]: Number(e.target.value) })}
                  />
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
      {chords ? (
        <ChordTimeline key={track.id} track={track} onChange={onChange} playBar={playBar} playStep={playStep} />
      ) : (
        <NotesView key={track.id} track={track} onChange={onChange} playStep={playStep} playBar={playBar} />
      )}
    </>
  );
}
