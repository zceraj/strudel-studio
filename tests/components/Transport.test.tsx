import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import App from '../../src/components/App';
import { getCycle, play, stop } from '../../src/controller/strudelEngine';
import { addSection, createExample, repeatSection, setSectionBars, writeDraft, DRAFT_KEY } from '../../src/model';

vi.mock('../../src/controller/strudelEngine', () => ({
  play: vi.fn(() => Promise.resolve()),
  stop: vi.fn(),
  preview: vi.fn(() => Promise.resolve()),
  getCycle: vi.fn(() => null),
}));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCycle).mockReturnValue(null);
  let p = createExample();
  p = setSectionBars(p, p.arrangement[0], 2);
  p = addSection(p, 1);
  p = setSectionBars(p, p.arrangement[1], 2);
  p = repeatSection(p, p.arrangement[0], 2);
  writeDraft(localStorage, p);
  render(<App />);
});
const seek = () => screen.getByRole('slider', { name: 'Playback position' });
const context = () => screen.getByRole('status', { name: 'Tracks section' });
const code = () => screen.getByTestId('generated-code').textContent?.trimEnd();
const follow = () => screen.getByRole('button', { name: 'Follow playback' });
const tick = async (at: number) => {
  vi.mocked(getCycle).mockReturnValue(at);
  await act(() => new Promise((r) => setTimeout(r, 65)));
};
const start = () => userEvent.click(screen.getByRole('button', { name: 'Play' }));

it('GUI-R14: choosing a position before Play starts at that bar without touching data or history', async () => {
  const before = code(),
    draft = localStorage.getItem(DRAFT_KEY);
  fireEvent.change(seek(), { target: { value: '3.5' } });
  expect(play).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Playback time')).toHaveTextContent('0:08.0 / 0:13.8');
  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  expect(code()).toBe(before);
  expect(localStorage.getItem(DRAFT_KEY)).toBe(draft);
  await start();
  expect(play).toHaveBeenLastCalledWith(before, 3.5);
});
it('GUI-R14: section and bar navigation distinguish reused occurrences and support keyboard edges', async () => {
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Seek to section' }), '2');
  expect(seek()).toHaveValue('4');
  const bar = screen.getByRole('spinbutton', { name: 'Seek to bar' });
  fireEvent.change(bar, { target: { value: '3' } });
  fireEvent.submit(bar.closest('form')!);
  expect(seek()).toHaveValue('2');
  fireEvent.keyDown(seek(), { key: 'PageUp' });
  expect(seek()).toHaveValue('3');
  fireEvent.keyDown(seek(), { key: 'ArrowRight', shiftKey: true });
  expect(seek()).toHaveValue('3.25');
  fireEvent.keyDown(seek(), { key: 'End' });
  expect(seek()).toHaveValue('5.9375');
  fireEvent.keyDown(seek(), { key: 'Home' });
  expect(seek()).toHaveValue('0');
});
it('GUI-R14: rapid active scrubbing coalesces; Stop cancels a pending seek and resumes from the cursor', async () => {
  await start();
  await tick(0.5);
  vi.mocked(play).mockClear();
  fireEvent.change(seek(), { target: { value: '1' } });
  fireEvent.change(seek(), { target: { value: '3' } });
  fireEvent.change(seek(), { target: { value: '5' } });
  await waitFor(() => expect(play).toHaveBeenCalledTimes(1));
  expect(play).toHaveBeenLastCalledWith(code(), 5);
  expect(stop).toHaveBeenCalled();
  await tick(5.25);
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  await start();
  expect(play).toHaveBeenLastCalledWith(code(), 5.25);
  vi.mocked(play).mockClear();
  fireEvent.change(seek(), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  await act(() => new Promise((r) => setTimeout(r, 80)));
  expect(play).not.toHaveBeenCalled();
});
it('GUI-R15: Tracks follow each playing occurrence; switching off freezes the view without reevaluation', async () => {
  expect(follow()).toHaveAttribute('aria-pressed', 'true');
  await start();
  await tick(2.25);
  expect(context()).toHaveTextContent('Following: Verse (section 2)');
  expect(screen.getByRole('group', { name: 'Pocket drums bars in Verse' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Pocket drums in bar 1' })).toHaveAttribute('aria-pressed', 'false');
  await tick(4.25);
  expect(context()).toHaveTextContent('Following: Intro (section 3)');
  const played = vi.mocked(play).mock.calls.length;
  await userEvent.click(follow());
  await tick(2.5);
  expect(context()).toHaveTextContent('Editing: Intro (section 3)');
  expect(play).toHaveBeenCalledTimes(played);
  await userEvent.click(follow());
  expect(context()).toHaveTextContent('Following: Verse (section 2)');
});
it('GUI-R15: selecting a section during playback pauses following, while seek remains independent', async () => {
  await start();
  await tick(2.25);
  const lane = screen.getByRole('list', { name: 'Sections in order' });
  await userEvent.click(within(lane).getAllByRole('button', { name: 'Intro, 2 bars' })[0]);
  expect(follow()).toHaveAttribute('aria-pressed', 'false');
  expect(context()).toHaveTextContent('Editing: Intro (section 1)');
  expect(seek()).toHaveValue('2.25');
  expect(play).toHaveBeenCalledTimes(1);
});
it('GUI-R14/R15: section-loop seeking stays local when inspecting another section; exiting resets transport', async () => {
  await userEvent.click(
    within(screen.getByRole('list', { name: 'Sections in order' })).getByRole('button', { name: 'Verse, 2 bars' }),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Loop this section' }));
  expect(seek()).toHaveAttribute('max', '1.9375');
  fireEvent.change(seek(), { target: { value: '1.5' } });
  await start();
  expect(play).toHaveBeenLastCalledWith(code(), 1.5);
  await tick(3.25);
  expect(context()).toHaveTextContent('Following: Verse (section 2)');
  expect(seek()).toHaveValue('1.25');
  await userEvent.click(
    within(screen.getByRole('list', { name: 'Sections in order' })).getAllByRole('button', {
      name: 'Intro, 2 bars',
    })[0],
  );
  expect(screen.getByRole('status', { name: 'Tracks section' })).toHaveTextContent('Editing: Intro');
  expect(screen.getByText('Loop: Verse', { exact: true })).toBeVisible();
  expect(seek()).toHaveAttribute('max', '1.9375');
  await userEvent.click(follow());
  await userEvent.click(screen.getByRole('button', { name: 'Looping this section' }));
  await waitFor(() => expect(play).toHaveBeenLastCalledWith(code(), 0));
  expect(seek()).toHaveAttribute('max', '5.9375');
});
it('GUI-R14: tempo changes recompute time from bars and preserve the stopped cursor', () => {
  fireEvent.change(seek(), { target: { value: '3' } });
  fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '120' } });
  expect(seek()).toHaveValue('3');
  expect(screen.getByLabelText('Playback time')).toHaveTextContent('0:06.0 / 0:12.0');
  expect(play).not.toHaveBeenCalled();
});

it('GUI-R14: Stop retains the absolute musical phase after a full song pass, while the timeline wraps', async () => {
  await start();
  await tick(9.25);
  expect(seek()).toHaveValue('3.25');
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  await start();
  expect(play).toHaveBeenLastCalledWith(code(), 9.25);
});

it('GUI-R14: valid plain-loop imports without arrangement sections retain a usable playback timeline', async () => {
  cleanup();
  const p = { ...createExample(), sections: [], arrangement: [] };
  writeDraft(localStorage, p);
  render(<App />);
  expect(screen.getByRole('region', { name: 'Playback timeline' })).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Seek to section' })).toBeDisabled();
  fireEvent.change(seek(), { target: { value: '1.5' } });
  await start();
  expect(play).toHaveBeenLastCalledWith(code(), 1.5);
});
