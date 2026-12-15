import { useState } from 'react';
import type { TrackChanges } from '../controller/useProject';
import type { Track } from '../model';
import ActionMenu from './ActionMenu';
interface Props {
  track: Track;
  index: number;
  count: number;
  onChange: (id: string, changes: TrackChanges) => void;
  onRemove: (id: string) => void;
  onDuplicate?: (id: string) => void;
  onMove?: (id: string, by: -1 | 1) => void;
}
export default function TrackActions({ track, index, count, onChange, onRemove, onDuplicate, onMove }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    const name = draft?.trim();
    if (name) onChange(track.id, { name });
    setDraft(null);
  };
  return (
    <div className="track-tools">
      {draft != null ? (
        <input
          autoFocus
          maxLength={80}
          aria-label={'New name for ' + track.name}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') setDraft(null);
          }}
        />
      ) : (
        <ActionMenu compact label={'Track actions for ' + track.name}>
          <span className="menu-caption">{track.name}</span>
          <button type="button" aria-label={'Rename ' + track.name} onClick={() => setDraft(track.name)}>
            Rename
          </button>
          {onDuplicate && (
            <button type="button" aria-label={'Duplicate ' + track.name} onClick={() => onDuplicate(track.id)}>
              Duplicate track
            </button>
          )}
          {onMove && (
            <>
              <button
                type="button"
                disabled={index === 0}
                aria-label={'Move ' + track.name + ' up'}
                onClick={() => onMove(track.id, -1)}
              >
                Move up
              </button>
              <button
                type="button"
                disabled={index === count - 1}
                aria-label={'Move ' + track.name + ' down'}
                onClick={() => onMove(track.id, 1)}
              >
                Move down
              </button>
            </>
          )}
          <hr />
          <button
            type="button"
            className="danger-text"
            aria-label={'Delete ' + track.name}
            onClick={() => onRemove(track.id)}
          >
            Delete track
          </button>
        </ActionMenu>
      )}
    </div>
  );
}
