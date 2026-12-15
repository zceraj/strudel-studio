import type { Project, Track } from '../model';
import { HELP_KEY } from '../controller/helpPreferences';
import Icon from './Icon';

const lessons = [
  [
    'Choose your first sound',
    'Click Drum Kit on the sound shelf to add a track. A track is one musical layer. You can also search for an instrument, or drag it into the track area.',
  ],
  [
    'Make your first beat',
    'Select a drum track to open the drum machine below. In the Kick row, click steps 1 and 9: the first cells of beats 1 and 3. Filled cells play a sound; empty cells are rests. Four steps make a beat, and 16 steps make a bar.',
  ],
  [
    'Press Play. Make it your own.',
    'Press Play to hear your composition. Some instruments may take a few seconds to load the first time. You can press Stop at any time. Try adjusting tempo or using Mute and Solo.',
  ],
  [
    'Bring in a melody or chords',
    'Add Grand Piano, then try the Pop progression in its editor. Chords are notes played together. Switch to Notes to draw a melody; drag right to hold a note longer. Record writes the keyboard notes you play into the pattern.',
  ],
  [
    'See how your music becomes code',
    'Select a track to highlight its Strudel code. s() chooses a sample, note() sets a pitch, and ~ is a rest. Save draft keeps work in this browser. Open Project → Export JSON for an editable file you can keep or reopen.',
  ],
];
interface Props {
  project: Project;
  selected?: Track;
  step: number;
  onStep: (step: number) => void;
  onOpenDrums: () => void;
  onClose: () => void;
}
export default function HelpGuide({ project, selected, step, onStep, onOpenDrums, onClose }: Props) {
  const [title, detail] = lessons[step];
  const drums = project.tracks.find((t) => t.type === 'drums');
  const close = () => {
    try {
      localStorage.setItem(HELP_KEY, 'yes');
    } catch {
      /* Optional preference only. */
    }
    onClose();
  };
  return (
    <section
      className="help-guide"
      id="getting-started-guide"
      tabIndex={-1}
      aria-label="Getting started"
      data-no-musical-typing
    >
      <div className="guide-icon">
        <Icon name="help" />
      </div>
      <div className="guide-copy">
        <div className="guide-title">
          <span className="eyebrow">
            Your sous-chef · Tip {step + 1} of {lessons.length}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Dismiss guide"
            title="Dismiss; reopen any time from Help"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        </div>
        <h2>{title}</h2>
        <p id="guide-tip" aria-live="polite">
          {detail}
        </p>
        {step === 1 && selected?.type === 'drums' && !selected.rows.some((r) => r.piece === 'bd') && (
          <p className="hint">
            Your Kick row has been changed or removed. Use “Add drum” to add Kick, then follow the highlighted steps.
          </p>
        )}
        <div className="guide-controls">
          {step === 1 && (
            <button type="button" className="btn guide-action" onClick={onOpenDrums}>
              {drums ? 'Open ' + drums.name + ' drum machine' : 'Add a drum kit'}
            </button>
          )}
          <span className="guide-nav">
            <button type="button" className="btn" disabled={step === 0} onClick={() => onStep(step - 1)}>
              Previous tip
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => (step === lessons.length - 1 ? close() : onStep(step + 1))}
            >
              {step === lessons.length - 1 ? 'Finish guide' : 'Next tip'}
            </button>
          </span>
        </div>
      </div>
    </section>
  );
}
