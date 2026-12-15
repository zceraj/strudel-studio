import { useMemo, useState } from 'react';
import { playbackBars, timelineSections } from '../controller/transport';
import PlaybackTimeline from './PlaybackTimeline';
import { usePlayback } from '../controller/usePlayback';
import { useProject } from '../controller/useProject';
import {
  createExample,
  createTrackFromSpec,
  isSong,
  LIMITS,
  locate,
  programLines,
  sectionById,
  setPart,
  type Project,
} from '../model';
import CompositionActions from './CompositionActions';
import ConfirmDialog from './ConfirmDialog';
import HelpGuide from './HelpGuide';
import { firstVisit } from '../controller/helpPreferences';
import CodePanel from './CodePanel';
import Editor from './Editor';
import NavBar from './NavBar';
import Palette from './Palette';
import PlaybackControls from './PlaybackControls';
import SongBar from './SongBar';
import TrackList from './TrackList';
import './App.css';
import './FinalPolish.css';

export default function App() {
  const session = useProject(undefined, true);
  const { project, lines, addTrack, updateTrack, removeTrack, updateSong, setBpm, clearTracks } = session;
  const [help, setHelp] = useState(firstVisit);
  const [guideStep, setGuideStep] = useState(0);
  const [examplePending, setExamplePending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(project.tracks[0]?.id ?? null);
  const selected = project.tracks.find((t) => t.id === selectedId);

  // The song: the selected place in the arrangement, and whether only that section plays (on repeat).
  const [songIndex, setSongIndex] = useState(0);
  const [loopSection, setLoopSection] = useState(false);
  const [loopIndex, setLoopIndex] = useState(0);
  const [followPlayback, setFollowPlayback] = useState(true);
  const index = Math.max(0, Math.min(songIndex, project.arrangement.length - 1));
  const loopAt = Math.max(0, Math.min(loopIndex, project.arrangement.length - 1));
  const loop = loopSection ? sectionById(project, project.arrangement[loopAt]) : undefined;
  const only = loop ? { index: loopAt, sectionId: loop.id } : undefined;

  // What plays (and what the code panel shows): the whole song, or just the looping section.
  const loopId = only?.sectionId;
  const playLines = useMemo(
    () => (loopId ? programLines(project, { section: loopId }) : lines),
    [project, lines, loopId],
  );
  const playCode = playLines.map((l) => l.text).join('\n');
  const playback = usePlayback(playCode, (cycle) => locate(project, cycle, only), {
    bars: playbackBars(project, only),
    key: only ? 'loop:' + only.index + ':' + only.sectionId : 'song',
  });
  const viewIndex = followPlayback && playback.position?.song ? playback.position.song.index : index;
  const section = isSong(project) ? sectionById(project, project.arrangement[viewIndex]) : undefined;
  const selectSection = (next: number) => {
    setSongIndex(next);
    if (playback.playing || playback.loading) setFollowPlayback(false);
  };
  const halt = () => {
    setSongIndex(viewIndex);
    playback.stop();
  };
  const toggleFollow = () => {
    if (followPlayback) setSongIndex(viewIndex);
    setFollowPlayback(!followPlayback);
  };
  const timeline = timelineSections(project);
  const seekSections = only
    ? timeline.filter((s) => s.index === only.index).map((s) => ({ ...s, start: 0 }))
    : timeline;

  const add = (spec: string) => {
    if (project.tracks.length >= LIMITS.tracks) {
      setActionError('This composition supports up to 32 tracks. Remove a track before adding another.');
      return;
    }
    const track = createTrackFromSpec(spec);
    addTrack(track, section?.id); // it plays in the section you are looking at
    setSelectedId(track.id);
  };
  const replace = (p: Project) => {
    playback.stop();
    playback.seek(0);
    setFollowPlayback(true);
    session.setProject(p);
    setSelectedId(p.tracks[0]?.id ?? null);
    setSongIndex(0);
    setLoopSection(false);
    setActionError(null);
  };

  const remove = (id: string) => {
    removeTrack(id);
    if (id === selectedId) setSelectedId(null);
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[aria-label="Track list"]')?.focus({ preventScroll: true });
    });
  };
  const clear = () => {
    playback.stop();
    playback.seek(0);
    setFollowPlayback(true);
    clearTracks();
    setSelectedId(null);
    setSongIndex(0);
    setLoopSection(false);
  };

  return (
    <div className="app">
      <a className="skip-link" href="#composer">
        Skip to composer
      </a>
      <div className="studio-chrome">
        <NavBar
          onHelp={() => {
            setHelp(true);
            requestAnimationFrame(() => {
              const guide = document.getElementById('getting-started-guide');
              guide?.focus({ preventScroll: true });
              guide?.scrollIntoView?.({ block: 'center', behavior: 'auto' });
            });
          }}
        >
          <CompositionActions
            project={project}
            savedAt={session.savedAt}
            dirty={session.dirty}
            error={session.storageError}
            onSave={session.save}
            onReplace={replace}
            onExample={() => setExamplePending(true)}
          />
        </NavBar>
        <PlaybackControls
          bpm={project.bpm}
          onBpmChange={setBpm}
          playing={playback.playing}
          loading={playback.loading}
          onPlay={playback.start}
          onStop={halt}
          error={playback.error}
          onUndo={session.undo}
          onRedo={session.redo}
          canUndo={session.canUndo}
          canRedo={session.canRedo}
          scope={loop ? 'Loop: ' + loop.name : 'Whole song'}
          trackCount={project.tracks.length}
          onClear={clear}
          canClear={project.tracks.length > 0 || project.arrangement.length > 1}
        />
      </div>
      {actionError && (
        <p role="alert" className="file-error">
          {actionError}
        </p>
      )}
      {examplePending && (
        <ConfirmDialog
          title="Load the example composition?"
          confirm="Load example"
          onCancel={() => setExamplePending(false)}
          onConfirm={() => {
            replace(createExample());
            setExamplePending(false);
          }}
        >
          <p>
            “Pocket pastry” combines a drum groove, bass melody and piano chords. This replaces your workspace. Export
            JSON first for a separate backup; Undo can restore the previous composition.
          </p>
        </ConfirmDialog>
      )}
      <main className="app-main" id="composer" tabIndex={-1}>
        <Palette onAdd={add} />
        <div className="app-center">
          <SongBar
            project={project}
            index={viewIndex}
            onIndex={selectSection}
            onChange={(change) => {
              const next = change(project);
              if (next.sections.length > LIMITS.sections || next.arrangement.length > LIMITS.arrangement)
                setActionError('Limit reached: 64 section definitions and 128 positions in the song.');
              else updateSong(next);
            }}
            loopSection={loopSection && loopAt === viewIndex}
            onLoopSection={(on) => {
              setLoopIndex(viewIndex);
              setLoopSection(on);
            }}
            playback={
              <PlaybackTimeline
                cycle={playback.cycle}
                bars={playbackBars(project, only)}
                bpm={project.bpm}
                sections={seekSections}
                playing={playback.playing}
                loading={playback.loading}
                loopName={loop?.name}
                follow={followPlayback}
                onFollow={toggleFollow}
                onSeek={playback.seek}
                onExitLoop={() => setLoopSection(false)}
              />
            }
            position={playback.position}
          />
          <TrackList
            tracks={project.tracks}
            selectedId={selectedId}
            position={playback.position}
            onSelect={setSelectedId}
            onChange={updateTrack}
            onRemove={remove}
            onAdd={add}
            onDuplicate={(id) => {
              if (project.tracks.length < LIMITS.tracks) session.duplicate(id);
              else setActionError('This composition supports up to 32 tracks.');
            }}
            onMove={session.move}
            section={section}
            sectionContext={
              section
                ? (followPlayback && playback.playing ? 'Following: ' : 'Editing: ') +
                  section.name +
                  ' (section ' +
                  (viewIndex + 1) +
                  ')'
                : undefined
            }
            onPart={section && ((trackId, bars) => updateSong((p) => setPart(p, section.id, trackId, bars)))}
          />
          {help && (
            <HelpGuide
              project={project}
              selected={selected}
              step={guideStep}
              onStep={setGuideStep}
              onClose={() => setHelp(false)}
              onOpenDrums={() => {
                const drums = project.tracks.find((t) => t.type === 'drums');
                if (drums) setSelectedId(drums.id);
                else add('drums');
                requestAnimationFrame(() =>
                  document.getElementById('track-editor')?.scrollIntoView?.({ block: 'nearest' }),
                );
              }}
            />
          )}
          <Editor
            track={selected}
            onChange={(c) => {
              if ('notes' in c && Array.isArray(c.notes) && c.notes.length > LIMITS.notes)
                setActionError('This track supports up to 2048 notes. Remove notes before adding more.');
              else if (selected) updateTrack(selected.id, c);
            }}
            position={section && playback.position?.song?.sectionId !== section.id ? null : playback.position}
            guideKick={help && guideStep === 1 && selected?.type === 'drums'}
          />
        </div>
        <CodePanel lines={playLines} selectedId={selectedId} name={project.name} />
      </main>
    </div>
  );
}
