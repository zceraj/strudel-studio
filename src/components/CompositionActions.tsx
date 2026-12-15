import { useRef, useState } from 'react';
import { downloadText } from '../controller/download';
import { MAX_FILE_BYTES, parseProject, serializeProject, type Project } from '../model';
import ActionMenu from './ActionMenu';
import ConfirmDialog from './ConfirmDialog';
import Icon from './Icon';

interface Props {
  project: Project;
  savedAt: string | null;
  dirty: boolean;
  error: string | null;
  onSave: () => boolean;
  onReplace: (p: Project) => void;
  onExample: () => void;
}
export default function CompositionActions(p: Props) {
  const file = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [pending, setPending] = useState<Project | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const saved = !p.dirty && !!p.savedAt;
  const status = p.dirty
    ? p.error
      ? 'Draft not saved'
      : 'Saving draft…'
    : saved
      ? 'Draft saved at ' + new Date(p.savedAt!).toLocaleTimeString()
      : 'Draft saves automatically';
  return (
    <section className="composition-actions" aria-label="Composition files and history">
      <p className="save-status" role="status" aria-label="Draft status" title={status}>
        <Icon name={saved ? 'check' : 'note'} />
        <span>{status}</span>
      </p>
      <button
        type="button"
        className="btn save-button"
        onClick={() => {
          p.onSave();
          setNotice('');
        }}
        title="Save one draft on this browser"
      >
        Save draft
      </button>
      <ActionMenu label="Project actions">
        <span className="menu-caption">This composition</span>
        <button type="button" onClick={() => file.current?.click()} disabled={reading}>
          <Icon name="folder" />
          <span>
            Import JSON<small>Open an editable composition file</small>
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            try {
              downloadText(p.project.name + '.json', serializeProject(p.project), 'application/json');
              setNotice('JSON download requested. Keep this editable file as a backup.');
              setError(null);
            } catch (e) {
              setError(String(e));
            }
          }}
        >
          <Icon name="code" />
          <span>
            Export JSON<small>Download a portable, editable backup</small>
          </span>
        </button>
        <button type="button" disabled={reading || !!pending} onClick={p.onExample}>
          <Icon name="note" />
          <span>
            Load example<small>Try the Pocket pastry composition</small>
          </span>
        </button>
        <p className="menu-note">Save draft stays in this browser. Export JSON travels with you.</p>
      </ActionMenu>
      <input
        ref={file}
        tabIndex={-1}
        className="visually-hidden"
        type="file"
        accept=".json,application/json"
        aria-label="Import composition file"
        onChange={async (e) => {
          const chosen = e.target.files?.[0];
          e.target.value = '';
          if (!chosen) return;
          const token = ++request.current;
          setReading(true);
          try {
            if (chosen.size > MAX_FILE_BYTES) throw new Error('Composition file exceeds 2 MB.');
            const parsed = parseProject(await chosen.text());
            if (token !== request.current) return;
            setError(null);
            setPending(parsed.project);
          } catch (e) {
            if (token === request.current) setError('Import failed. Your composition is unchanged. ' + String(e));
          } finally {
            if (token === request.current) setReading(false);
          }
        }}
      />
      <span className="visually-hidden" aria-live="polite">
        {reading ? 'Reading composition file…' : notice}
      </span>
      {notice && (
        <p className="action-notice">
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss file notice" onClick={() => setNotice('')}>
            <Icon name="close" />
          </button>
        </p>
      )}
      {(error || p.error) && (
        <p className="file-error" role="alert">
          {error || p.error}
        </p>
      )}
      {pending && (
        <ConfirmDialog
          title="Open imported composition?"
          confirm="Open composition"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            p.onReplace(pending);
            setPending(null);
            setNotice('Composition imported. Undo can restore the previous composition.');
          }}
        >
          <p>
            Replace the workspace with “{pending.name}”? Export your current composition first if you want a separate
            backup.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
