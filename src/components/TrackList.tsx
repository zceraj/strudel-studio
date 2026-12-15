import { useMemo, useState, type CSSProperties } from 'react';
import type { TrackChanges } from '../controller/useProject';
import {
  DRUM_KITS,
  EIGHTHS_PER_BAR,
  FEATURED_KITS,
  INSTRUMENT_GROUPS,
  INSTRUMENTS,
  STEPS_PER_BAR,
  kitCount,
  kitLabel,
  styleHits,
  type PlayPosition,
  type Section,
  type Track,
} from '../model';
import { DRAG_TYPE } from './Palette';
import TrackActions from './TrackActions';
import Icon from './Icon';
import { trackColor } from './trackColor';
import './TrackList.css';

interface Props {
  tracks: Track[];
  selectedId: string | null;
  /** Playhead (bar and step), or null when stopped. */
  position: PlayPosition | null;
  onSelect: (id: string) => void;
  onChange: (id: string, changes: TrackChanges) => void;
  onRemove: (id: string) => void;
  onAdd: (spec: string) => void;
  onDuplicate?: (id: string) => void;
  onMove?: (id: string, by: -1 | 1) => void;
  /** In a song: the section being edited. The timeline is then that section, and each track can be in it or not. */
  section?: Section;
  sectionContext?: string;
  /** Set the bars a track plays in the section (null = not in it). */
  onPart?: (trackId: string, bars: boolean[] | null) => void;
}

/**
 * Which steps of the timeline have anything playing, for the overview strip.
 * The timeline is `span` bars long; a shorter loop repeats across it, as it does when it plays.
 * `perBar` cells per bar (16, or 4 for long sections): a cell is on if any of its steps is.
 */
function activity(t: Track, span: number, perBar: number): boolean[] {
  const loop = t.bars * STEPS_PER_BAR;
  let on: (step: number) => boolean;
  if (t.type === 'drums') on = (s) => t.rows.some((r) => r.steps[s] && kitCount(t.kit, r.piece) > 0);
  else if (t.mode === 'chords') {
    const hits = new Set(styleHits(t.style).map((h) => h.step));
    const eighth = STEPS_PER_BAR / EIGHTHS_PER_BAR;
    on = (s) =>
      hits.has(s % STEPS_PER_BAR) &&
      t.chords.some((c) => Math.floor(s / eighth) >= c.start && Math.floor(s / eighth) < c.start + c.len);
  } else on = (s) => t.notes.some((n) => s >= n.step && s < n.step + n.len);
  const group = STEPS_PER_BAR / perBar;
  return Array.from({ length: span * perBar }, (_, c) =>
    Array.from({ length: group }, (_, k) => on((c * group + k) % loop)).some(Boolean),
  );
}

/** Bar numbers across the top of the track area, lined up with every track's strip. */
function TimelineRuler({ span, playBar }: { span: number; playBar: number | null }) {
  return (
    <div className="timeline-ruler">
      {Array.from({ length: span }, (_, b) => (
        <span key={b} className={b === playBar ? 'playing' : undefined}>
          {b + 1}
        </span>
      ))}
    </div>
  );
}

/** The sound picker inside each track: drum kits, or instruments grouped by type. */
function SoundSelect({ track, onChange }: { track: Track; onChange: Props['onChange'] }) {
  if (track.type === 'drums') {
    const others = Object.keys(DRUM_KITS)
      .filter((k) => !FEATURED_KITS.includes(k))
      .sort();
    return (
      <select
        className="track-sound"
        value={track.kit}
        aria-label={`${track.name} kit`}
        onChange={(e) => {
          const kit = e.target.value;
          onChange(track.id, {
            kit,
            rows: track.rows.map((r) => ({
              ...r,
              variant: kitCount(kit, r.piece) ? r.variant % kitCount(kit, r.piece) : r.variant,
            })),
          });
        }}
      >
        <optgroup label="Popular kits">
          {FEATURED_KITS.map((k) => (
            <option key={k || 'default'} value={k}>
              {kitLabel(k)}
            </option>
          ))}
        </optgroup>
        <optgroup label="All kits">
          {others.map((k) => (
            <option key={k} value={k}>
              {kitLabel(k)}
            </option>
          ))}
        </optgroup>
      </select>
    );
  }
  return (
    <select
      className="track-sound"
      value={track.instrument}
      aria-label={`${track.name} instrument`}
      onChange={(e) => {
        const inst = INSTRUMENTS[e.target.value];
        onChange(track.id, { instrument: inst.id, name: inst.label, octave: inst.octave, tone: 0 });
      }}
    >
      {INSTRUMENT_GROUPS.map((g) => (
        <optgroup key={g.category} label={g.label}>
          {g.instruments.map((i) => (
            <option key={i.id} value={i.id}>
              {i.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

/** The track list (GarageBand's tracks area). Drop a sidebar tile anywhere on it to add a track at the bottom. */
export default function TrackList({
  tracks,
  selectedId,
  position,
  onSelect,
  onChange,
  onRemove,
  onAdd,
  onDuplicate,
  onMove,
  section,
  sectionContext,
  onPart,
}: Props) {
  const [dragOver, setDragOver] = useState(false);
  // The timeline: the section being edited, or else as long as the longest loop (every loop length
  // divides the next, so they all line up).
  const span = section ? section.bars : Math.max(1, ...tracks.map((t) => t.bars));
  // In a song, the playhead shows only while this section is the one playing.
  const playBar = !position
    ? null
    : section
      ? position.song?.sectionId === section.id
        ? position.song.bar
        : null
      : position.bar % span;
  const playStep = position && playBar != null ? playBar * STEPS_PER_BAR + position.step : null;
  // Long sections show beats instead of sixteenths, so the strips don't turn into hundreds of cells.
  const perBar = span > 8 ? 4 : STEPS_PER_BAR;
  // Audio-clock renders must not scan every note in every track again.
  const activities = useMemo(() => tracks.map((t) => activity(t, span, perBar)), [tracks, span, perBar]);
  const playCell = playStep == null ? null : Math.floor(playStep / (STEPS_PER_BAR / perBar));
  const timeline = { '--steps': span * perBar, '--bars': span } as CSSProperties;

  return (
    <section
      className={dragOver ? 'panel tracks-panel drag-over' : 'panel tracks-panel'}
      aria-label="Track list"
      tabIndex={-1}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const spec = e.dataTransfer.getData(DRAG_TYPE);
        if (spec === 'drums' || (spec.startsWith('instrument:') && Object.hasOwn(INSTRUMENTS, spec.slice(11))))
          onAdd(spec);
      }}
    >
      <div className="tracks-heading">
        <div className="tracks-title">
          <span className="eyebrow">Layers of your song</span>
          <h2>
            Tracks <small>{tracks.length}</small>
          </h2>
        </div>
        {sectionContext && tracks.length > 0 && (
          <p className="track-section-context" role="status" aria-label="Tracks section">
            {sectionContext}
          </p>
        )}
        <div className="track-instructions">
          <p>Select a track to open its editor</p>
          <p>Mute / Solo apply to the whole song.</p>
        </div>
        {section && tracks.length > 0 && (
          <p
            className="participation-legend"
            title="Click a track's numbered bars to change where it plays in this section."
          >
            <span>
              <i className="legend-solid" aria-hidden="true" />
              Plays in this bar
            </span>
            <span>
              <i className="legend-stripe" aria-hidden="true" />
              Sits out
            </span>
          </p>
        )}
      </div>
      <ul className="track-list" aria-label="Tracks" style={timeline}>
        {tracks.length > 0 && (
          <li className="timeline-row" aria-hidden="true">
            <TimelineRuler span={span} playBar={playBar} />
          </li>
        )}
        {playStep != null && tracks.length > 0 && (
          // One line through every track, like the playhead in a DAW. It sits in the strips' column.
          <li
            className="playhead-lane"
            aria-hidden="true"
            data-testid="playhead"
            style={{ gridRow: `1 / span ${tracks.length + 1}` }}
          >
            <span style={{ left: `${(playStep / (span * STEPS_PER_BAR)) * 100}%` }} />
          </li>
        )}
        {tracks.map((t, trackIndex) => {
          const part = section?.parts[t.id];
          return (
            <li
              key={t.id}
              className={[
                'track',
                trackColor(t),
                t.id === selectedId && 'selected',
                t.muted && 'muted',
                section && !part && 'not-in-section',
              ]
                .filter(Boolean)
                .join(' ')}
              data-testid="track"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('button, select, input')) onSelect(t.id);
              }}
            >
              <div className="track-head">
                <button
                  type="button"
                  className="track-name"
                  aria-current={t.id === selectedId}
                  onClick={() => onSelect(t.id)}
                >
                  <Icon name={t.type === 'drums' ? 'drums' : INSTRUMENTS[t.instrument].category} />
                  <span>{t.name}</span>
                </button>
                <SoundSelect track={t} onChange={onChange} />
                <div className="track-ctrls">
                  <button
                    type="button"
                    className="ms m"
                    aria-pressed={t.muted}
                    aria-label={`Mute ${t.name}`}
                    title="Mute: silence this track in the whole song"
                    onClick={() => onChange(t.id, t.muted ? { muted: false } : { muted: true, solo: false })}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path className="fill" d="M2 6h2.5L8 3v10L4.5 10H2z" />
                      <path d="M10.5 6l4 4M14.5 6l-4 4" />
                    </svg>
                    <span>Mute</span>
                  </button>
                  <button
                    type="button"
                    className="ms s"
                    aria-pressed={t.solo}
                    aria-label={`Solo ${t.name}`}
                    title="Solo: hear only soloed tracks in the whole song"
                    onClick={() => onChange(t.id, t.solo ? { solo: false } : { solo: true, muted: false })}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M2.5 10V8a5.5 5.5 0 0 1 11 0v2" />
                      <rect className="fill" x="1.75" y="9" width="3" height="4.5" rx="1" />
                      <rect className="fill" x="11.25" y="9" width="3" height="4.5" rx="1" />
                    </svg>
                    <span>Solo</span>
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={t.volume}
                    aria-label={`${t.name} volume`}
                    title="Volume"
                    onChange={(e) => onChange(t.id, { volume: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="strip">
                <div className="region" aria-hidden="true">
                  {activities[trackIndex].map((on, i) => (
                    <i
                      key={i}
                      className={[on && 'on', i % perBar === 0 && i > 0 && 'bar-start', i === playCell && 'playing']
                        .filter(Boolean)
                        .join(' ')}
                    />
                  ))}
                </div>
                {section && onPart && (
                  // One switch per bar over the strip: does this track play in this bar of the section?
                  <div className="bar-switches" role="group" aria-label={`${t.name} bars in ${section.name}`}>
                    {Array.from({ length: section.bars }, (_, b) => {
                      const plays = !!part?.[b];
                      return (
                        <button
                          key={b}
                          type="button"
                          aria-pressed={plays}
                          aria-label={`${t.name} in bar ${b + 1}`}
                          title={`Bar ${b + 1}: ${plays ? 'plays (click to silence)' : 'silent (click to play)'}`}
                          onClick={() =>
                            onPart(
                              t.id,
                              Array.from({ length: section.bars }, (_, i) => (i === b ? !plays : !!part?.[i])),
                            )
                          }
                        >
                          {b + 1}
                          <span className="visually-hidden">{plays ? ': plays' : ': sits out'}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <TrackActions
                track={t}
                index={trackIndex}
                count={tracks.length}
                onChange={onChange}
                onRemove={onRemove}
                onDuplicate={onDuplicate}
                onMove={onMove}
              />
            </li>
          );
        })}
        <li className="drop">
          {tracks.length
            ? 'Drop here to add a track'
            : 'No tracks yet. Drag the drum kit or an instrument here, or pick one from the sound shelf.'}
          {!tracks.length && (
            <div>
              <strong>Make your first loop.</strong> Add a drum kit, then click cells in its editor to place beats.
              <br />
              <button type="button" className="btn primary" onClick={() => onAdd('drums')}>
                Start with a drum kit
              </button>
            </div>
          )}
        </li>
      </ul>
    </section>
  );
}
