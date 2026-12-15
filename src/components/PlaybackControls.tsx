import { useRef, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import Icon from './Icon';
import './PlaybackControls.css';

interface Props {
  bpm: number;
  onBpmChange: (bpm: number) => void;
  playing: boolean;
  loading?: boolean;
  onPlay: () => void;
  onStop: () => void;
  error: string | null;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  scope: string;
  trackCount: number;
  onClear: () => void;
  canClear: boolean;
}
export default function PlaybackControls(p: Props) {
  const undo = useRef<HTMLButtonElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearNotice, setClearNotice] = useState('');
  const active = p.playing || p.loading;
  return (
    <div className="toolbar" role="region" aria-label="Playback controls">
      <button
        type="button"
        className="transport"
        onClick={active ? p.onStop : p.onPlay}
        aria-label={active ? 'Stop' : 'Play'}
        title={active ? 'Stop playback, including pending loading' : 'Play the composition'}
      >
        <svg viewBox="0 0 14 14" aria-hidden="true">
          {active ? <rect x="2" y="2" width="10" height="10" rx="1" /> : <path d="M3 1.5v11l9.5-5.5z" />}
        </svg>
        <span>{p.loading ? 'Cancel loading' : p.playing ? 'Stop' : 'Play'}</span>
      </button>
      <div className="transport-state" role="status" aria-live="polite">
        <span className={'state-dot ' + (active ? 'active' : '')} aria-hidden="true" />
        <span>
          {p.loading ? 'Loading audio…' : p.playing ? 'Playing' : 'Ready'}
          <small>{p.scope}</small>
        </span>
      </div>
      <div className="history-actions" role="group" aria-label="Edit history">
        <button
          type="button"
          className="btn"
          aria-label="Undo"
          ref={undo}
          title="Undo the last composition edit"
          disabled={!p.canUndo}
          onClick={p.onUndo}
        >
          <Icon name="undo" />
          <span>Undo</span>
        </button>
        <button
          type="button"
          className="btn"
          aria-label="Redo"
          title="Redo an undone edit"
          disabled={!p.canRedo}
          onClick={p.onRedo}
        >
          <Icon name="redo" />
          <span>Redo</span>
        </button>
      </div>
      <button
        type="button"
        className="btn clear-workspace"
        aria-label="Clear workspace"
        title="Clear workspace; asks before removing tracks and sections"
        disabled={!p.canClear}
        onClick={() => {
          setClearNotice('');
          setConfirmClear(true);
        }}
      >
        <Icon name="trash" />
        <span className="clear-label">Clear workspace</span>
      </button>
      <label className="tempo" title="Tempo in beats per minute">
        <span>Tempo</span>
        <input
          type="range"
          min={60}
          max={180}
          value={p.bpm}
          onChange={(e) => p.onBpmChange(Number(e.target.value))}
          aria-label="Tempo"
          title="Tempo in beats per minute"
        />
        <output>
          {p.bpm} <small>BPM</small>
        </output>
      </label>
      <span className="transport-meter" role="status" aria-label="Track count" aria-live="polite">
        <Icon name="layers" />
        <span>
          {p.trackCount} {p.trackCount === 1 ? 'track' : 'tracks'}
        </span>
      </span>
      <span className="visually-hidden" aria-live="polite">
        {clearNotice}
      </span>
      {confirmClear && (
        <ConfirmDialog
          title="Clear the workspace?"
          confirm="Clear all"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => {
            p.onClear();
            setConfirmClear(false);
            setClearNotice('Workspace cleared. Undo can restore the previous composition.');
            requestAnimationFrame(() => undo.current?.focus({ preventScroll: true }));
          }}
        >
          <p>
            Remove all tracks and sections? Your composition name and tempo stay. Undo can restore your work in this
            session.
          </p>
        </ConfirmDialog>
      )}
      {p.error && (
        <p className="toolbar-error" role="alert">
          {p.error}
        </p>
      )}
    </div>
  );
}
