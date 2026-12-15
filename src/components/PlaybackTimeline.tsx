import { useEffect, useRef, type CSSProperties } from 'react';
import { cycleSeconds, formatPlaybackTime, SEEK_STEP, seekCycle, type TimelineSection } from '../controller/transport';
import Icon from './Icon';
import './PlaybackTimeline.css';

interface Props {
  cycle: number;
  bars: number;
  bpm: number;
  sections: TimelineSection[];
  playing: boolean;
  loading: boolean;
  loopName?: string;
  follow: boolean;
  onFollow: () => void;
  onSeek: (cycle: number) => void;
  onExitLoop?: () => void;
}
/** Dedicated transport controls: section cards continue to select/edit, never seek implicitly. */
export default function PlaybackTimeline(p: Props) {
  const bar = useRef<HTMLInputElement>(null);
  const currentBar = Math.min(p.bars, Math.floor(p.cycle) + 1);
  useEffect(() => {
    if (bar.current && document.activeElement !== bar.current) bar.current.value = String(currentBar);
  }, [currentBar]);
  const current = [...p.sections].reverse().find((s) => p.cycle >= s.start) ?? p.sections[0];
  const max = Math.max(0, p.bars - SEEK_STEP),
    value = Math.min(max, p.cycle);
  const now = formatPlaybackTime(cycleSeconds(p.cycle, p.bpm)),
    total = formatPlaybackTime(cycleSeconds(p.bars, p.bpm));
  const context = p.loopName
    ? 'Loop: ' + p.loopName
    : current
      ? current.name + ' (section ' + (current.index + 1) + ')'
      : 'Composition';
  const description = context + ', bar ' + currentBar + ' of ' + p.bars + ', ' + now + ' of ' + total;
  return (
    <section className="playback-timeline" aria-label="Playback timeline" data-no-musical-typing>
      <div className="timeline-head">
        <div>
          <h3>{p.loopName ? 'Section playback' : 'Song playback'}</h3>
          <p aria-live="off">
            {context} · Bar {currentBar} of {p.bars}
          </p>
        </div>
        <output className="playback-time" aria-label="Playback time" aria-live="off">
          {now} <span>/ {total}</span>
        </output>
        <button
          type="button"
          className="btn beginning"
          aria-label="Return to beginning"
          title="Return to the beginning of the current song or section loop"
          onClick={() => p.onSeek(0)}
        >
          <Icon name="undo" />
          <span>Start</span>
        </button>
        {p.loopName && (
          <button
            type="button"
            className="btn"
            onClick={p.onExitLoop}
            title="Leave the section loop; playback position resets to the start of the song"
          >
            Whole song
          </button>
        )}
      </div>
      <input
        className="seek-slider"
        type="range"
        aria-label="Playback position"
        aria-valuetext={description}
        min={0}
        max={max}
        step={SEEK_STEP}
        value={value}
        title="Drag to seek; arrows move one step, Page Up/Down one bar, Home/End to the edges"
        style={{ '--seek-progress': (value / Math.max(SEEK_STEP, max)) * 100 + '%' } as CSSProperties}
        onChange={(e) => p.onSeek(Number(e.target.value))}
        onKeyDown={(e) => {
          let next: number | undefined;
          if (e.key === 'Home') next = 0;
          else if (e.key === 'End') next = max;
          else if (e.key === 'PageUp') next = value + 1;
          else if (e.key === 'PageDown') next = value - 1;
          else if (e.shiftKey && e.key === 'ArrowRight') next = value + 0.25;
          else if (e.shiftKey && e.key === 'ArrowLeft') next = value - 0.25;
          if (next != null) {
            e.preventDefault();
            p.onSeek(seekCycle(next, p.bars));
          }
        }}
      />
      <div className="timeline-navigation">
        <label>
          Section{' '}
          <select
            aria-label="Seek to section"
            value={current?.index ?? 0}
            disabled={p.sections.length < 2}
            onChange={(e) => {
              const section = p.sections.find((s) => s.index === Number(e.target.value));
              if (section) p.onSeek(section.start);
            }}
          >
            {!p.sections.length && <option value={0}>No sections</option>}
            {p.sections.map((s) => (
              <option key={s.index} value={s.index}>
                {s.index + 1}. {s.name}
              </option>
            ))}
          </select>
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = Number(bar.current?.value);
            if (Number.isInteger(value) && value >= 1 && value <= p.bars) p.onSeek(value - 1);
          }}
        >
          <label>
            Bar{' '}
            <input
              ref={bar}
              type="number"
              aria-label="Seek to bar"
              min={1}
              max={p.bars}
              step={1}
              required
              defaultValue={currentBar}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.currentTarget.value = String(currentBar);
                }
              }}
            />
          </label>
          <button type="submit" className="btn" title="Jump to this bar">
            Go
          </button>
        </form>
        <button
          type="button"
          className="btn follow-playback"
          aria-pressed={p.follow}
          onClick={p.onFollow}
          title="When on, Tracks follow the section currently playing. Switch off or select a section card to inspect another section."
        >
          <Icon name="layers" />
          Follow playback
        </button>
      </div>
      <p className="timeline-hint">
        {p.loading ? 'Seeking / loading audio… ' : p.playing ? 'Playing. ' : 'Choose a start before Play. '}
        Drag or use arrow keys to seek in sixteenth steps. Section cards choose what you edit.
      </p>
    </section>
  );
}
