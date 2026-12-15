import { useState } from 'react';
import { previewDrum } from '../controller/preview';
import { DRUM_PIECES, STEPS_PER_BAR, emptySteps, kitCount, kitLabel, type DrumRow, type DrumTrack } from '../model';
import Icon from './Icon';
import { BarTabs, BeatGroups, Ruler, Stepper } from './EditorParts';
import { cellClass, visibleStep } from './cellClass';

interface Props {
  track: DrumTrack;
  onChange: (changes: Partial<DrumTrack>) => void;
  playStep: number | null;
  /** Playhead bar, counted up to MAX_BARS (this track uses it modulo its length), or null. */
  playBar: number | null;
  guideKick?: boolean;
}

/** Step sequencer: one row per drum, 16 steps per bar, one bar on screen at a time. */
export default function DrumEditor({ track, onChange, playStep, playBar, guideKick }: Props) {
  const [sampleHelp, setSampleHelp] = useState(false);
  const [tab, setTab] = useState(0);
  const view = Math.min(tab, track.bars - 1);
  const off = view * STEPS_PER_BAR;
  const bar = playBar == null ? null : playBar % track.bars;
  const step = visibleStep(playStep, bar, view);
  const copyBar = () =>
    onChange({
      rows: track.rows.map((r) => ({ ...r, steps: r.steps.map((_, i) => r.steps[off + (i % STEPS_PER_BAR)]) })),
    });
  const setRow = (r: number, changes: Partial<DrumRow>) =>
    onChange({ rows: track.rows.map((row, i) => (i === r ? { ...row, ...changes } : row)) });
  const unused = Object.keys(DRUM_PIECES).filter((p) => !track.rows.some((r) => r.piece === p));

  return (
    <>
      <p className="hint">
        Click a cell to add a hit; click again for a rest. Four cells make one beat; 16 make one bar. Filled cells play.
        Rows marked “not in kit” stay silent.
      </p>
      <BarTabs bars={track.bars} view={view} onView={setTab} playBar={bar} onCopy={copyBar} />
      <div className="grid-scroll">
        <div className="grid drum-grid">
          <div className="grid-row drum-grid-header">
            <span className="drum-col-heading">Drum type</span>
            <span
              className="sample-heading"
              onPointerEnter={() => setSampleHelp(true)}
              onPointerLeave={(e) => {
                if (!e.currentTarget.contains(document.activeElement)) setSampleHelp(false);
              }}
            >
              <button
                type="button"
                className="sample-help"
                title="Select a sound variation of the same drum without changing its rhythm."
                aria-describedby="drum-sample-tip"
                onFocus={() => setSampleHelp(true)}
                onBlur={() => setSampleHelp(false)}
                onClick={() => setSampleHelp(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSampleHelp(false);
                    e.stopPropagation();
                  }
                }}
              >
                Sample <Icon name="help" />
              </button>
              <span className="sample-tip" id="drum-sample-tip" role="tooltip" hidden={!sampleHelp}>
                Choose a sound variation of the same drum. This changes its sound, not its rhythm. Use minus or plus; a
                single-sound drum has one variation.
              </span>
            </span>
            <Ruler playStep={step} />
            <span />
          </div>
          {track.rows.map((row, r) => {
            const count = kitCount(track.kit, row.piece);
            const name = DRUM_PIECES[row.piece];
            return (
              <div
                key={row.piece}
                className={count ? 'grid-row' : 'grid-row missing'}
                title={count ? undefined : `${kitLabel(track.kit)} has no ${name.toLowerCase()}`}
              >
                <span className="row-label">
                  <select
                    className="drum-sound"
                    aria-label={name + ' sound'}
                    value={row.piece}
                    title="Change this row's drum sound; the beat pattern stays"
                    onChange={(e) => setRow(r, { piece: e.target.value, variant: 0 })}
                  >
                    {[row.piece, ...unused].map((p) => (
                      <option key={p} value={p} disabled={!kitCount(track.kit, p)}>
                        {DRUM_PIECES[p]}
                      </option>
                    ))}
                  </select>
                </span>
                <span className="sample-choice" aria-label={`${name} sample options`}>
                  {count > 1 && (
                    <Stepper
                      label={`${name} sample`}
                      value={row.variant + 1}
                      min={1}
                      max={count}
                      onChange={(v) => {
                        setRow(r, { variant: v - 1 });
                        previewDrum(track, { ...row, variant: v - 1 });
                      }}
                    />
                  )}
                  {count === 1 && <span className="single-sound">Single sound</span>}
                  {!count && <em>not in kit</em>}
                </span>
                <div className="cells" role="group" aria-label={`${name} steps`}>
                  <BeatGroups>
                    {row.steps.slice(off, off + STEPS_PER_BAR).map((on, i) => (
                      <button
                        key={i}
                        type="button"
                        className={cellClass(on, i, step)}
                        aria-pressed={on}
                        disabled={!count}
                        data-guided={guideKick && row.piece === 'bd' && (i === 0 || i === 8) ? true : undefined}
                        aria-describedby={
                          guideKick && row.piece === 'bd' && (i === 0 || i === 8) ? 'guide-tip' : undefined
                        }
                        title={on ? 'Hit: click to turn into a rest' : 'Rest: click to add a hit'}
                        aria-label={`${name} step ${i + 1}`}
                        onClick={() => {
                          setRow(r, { steps: row.steps.map((s, j) => (j === off + i ? !s : s)) });
                          if (!on) previewDrum(track, row);
                        }}
                      />
                    ))}
                  </BeatGroups>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove ${name} row`}
                  title="Remove this drum"
                  onClick={() => onChange({ rows: track.rows.filter((_, i) => i !== r) })}
                >
                  <Icon name="close" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="editor-footer">
        <label>
          Add drum{' '}
          <select
            value=""
            onChange={(e) =>
              e.target.value &&
              onChange({
                rows: [...track.rows, { piece: e.target.value, variant: 0, steps: emptySteps(track.bars) }],
              })
            }
          >
            <option value="">Choose…</option>
            {unused.map((p) => (
              <option key={p} value={p} disabled={!kitCount(track.kit, p)}>
                {DRUM_PIECES[p]}
                {kitCount(track.kit, p) ? '' : ' (not in this kit)'}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn"
          onClick={() => onChange({ rows: track.rows.map((r) => ({ ...r, steps: r.steps.map(() => false) })) })}
        >
          Clear pattern
        </button>
      </div>
    </>
  );
}
