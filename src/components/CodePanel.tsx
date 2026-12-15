import Icon from './Icon';
import { useRef, useState } from 'react';
import type { CodeLine } from '../model';
import { downloadText } from '../controller/download';
import './CodePanel.css';

/** Mid-size screens (matches the 761–1200px rule in App.css): no room for the code beside the workspace. */
const CRAMPED = '(min-width: 761px) and (max-width: 1200px)';
const cramped = () => typeof window !== 'undefined' && !!window.matchMedia?.(CRAMPED).matches;

interface Props {
  lines: CodeLine[];
  /** Lines from this track are highlighted. */
  selectedId: string | null;
  name?: string;
}

/**
 * Shows the Strudel code generated from the workspace so users can connect what they build to the language.
 * Can be collapsed to a narrow strip to give the workspace more room. On mid-size screens it starts
 * collapsed and opens over the workspace; on phones it sits below the workspace.
 * Read-only by design: visual state, generated code and the audio program share a single model.
 */
export default function CodePanel({ lines, selectedId, name = 'composition' }: Props) {
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(() => !cramped());
  const [wrap, setWrap] = useState(false);
  const [feedback, setFeedback] = useState('');
  const text = lines.map((l) => l.text).join('\n');
  const label = open ? 'Hide code' : 'Show code';

  return (
    <aside
      className={open ? 'panel code-panel' : 'panel code-panel collapsed'}
      aria-label="Generated Strudel code"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open && cramped()) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <div className="code-panel-header">
        <button
          type="button"
          className="code-panel-toggle"
          ref={toggle}
          aria-expanded={open}
          aria-controls="generated-code"
          aria-label={label}
          title={label}
          onClick={() => setOpen(!open)}
        >
          <Icon name="code" />
          {!open && <span className="collapsed-code-label">Strudel code</span>}
        </button>
        <h2>Strudel code</h2>
        <span className="read-only">Read only</span>
      </div>
      {open && (
        <div className="code-actions">
          <label className="code-wrap">
            <input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} /> Wrap lines
          </label>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setFeedback('Code copied.');
              } catch {
                setFeedback('Clipboard unavailable. Download the code instead.');
              }
            }}
          >
            Copy code
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                downloadText(name + '.strudel', text, 'text/plain');
                setFeedback('Code download requested.');
              } catch {
                setFeedback('Download unavailable. Select and copy the code below.');
              }
            }}
          >
            Download code
          </button>
        </div>
      )}
      <pre
        className={wrap ? 'wrap-code' : undefined}
        tabIndex={0}
        aria-label="Generated code, scroll to read"
        id="generated-code"
        data-testid="generated-code"
        hidden={!open}
      >
        {lines.map((l, i) => {
          const cls = [l.text.trim().startsWith('//') && 'comment', l.trackId && l.trackId === selectedId && 'hl'];
          return (
            <code key={i} className={cls.filter(Boolean).join(' ') || undefined}>
              {l.text.trim().startsWith('//')
                ? l.text
                : l.text.split(/("(?:[^"\\]|\\.)*"|\b\d+(?:\.\d+)?\b|\b[a-zA-Z]\w*(?=\())/g).map((token, index) => (
                    <span
                      key={index}
                      className={
                        token.startsWith('"')
                          ? 'syntax-string'
                          : /^\d/.test(token)
                            ? 'syntax-number'
                            : /^\w+$/.test(token)
                              ? 'syntax-function'
                              : undefined
                      }
                    >
                      {token}
                    </span>
                  ))}
              {'\n'}
            </code>
          );
        })}
      </pre>
      {open && (
        <p className="code-note">This updates as you edit. The highlighted lines belong to the selected track.</p>
      )}
      {open && (
        <p className="code-note" aria-live="polite">
          {feedback ||
            'Read-only: ~ is a rest, _ holds a note. s() selects samples, note() sets pitch and .gain() controls volume. Download exports exactly the code shown, including a selected section loop.'}
        </p>
      )}
    </aside>
  );
}
