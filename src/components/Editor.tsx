import type { PlayPosition } from '../controller/usePlayback';
import type { TrackChanges } from '../controller/useProject';
import type { Track } from '../model';
import DrumEditor from './DrumEditor';
import { LoopLength } from './EditorParts';
import InstrumentEditor from './InstrumentEditor';
import { trackColor, trackSubtitle } from './trackColor';
import './Editor.css';

interface Props {
  track: Track | undefined;
  onChange: (changes: TrackChanges) => void;
  position: PlayPosition | null;
  guideKick?: boolean;
}

/** Editor for the selected track: a drum grid, or chords / notes for instruments. */
export default function Editor({ track, onChange, position, guideKick }: Props) {
  return (
    <section
      className={`panel editor ${track ? trackColor(track) : ''}`}
      aria-label="Editor"
      id="track-editor"
      tabIndex={-1}
    >
      {!track ? (
        <p className="hint">Add a track from the sound shelf, then select it to edit it here.</p>
      ) : (
        <>
          <div className="editor-title">
            <h2>{track.name}</h2>
            <span>{trackSubtitle(track)}</span>
            <LoopLength key={track.id} track={track} onChange={onChange} />
          </div>
          {track.type === 'drums' ? (
            <DrumEditor
              key={track.id}
              track={track}
              onChange={onChange}
              playStep={position?.step ?? null}
              playBar={position?.bar ?? null}
              guideKick={guideKick}
            />
          ) : (
            <InstrumentEditor
              track={track}
              onChange={onChange}
              playStep={position?.step ?? null}
              playBar={position?.bar ?? null}
            />
          )}
        </>
      )}
    </section>
  );
}
