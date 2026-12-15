import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import App from '../../src/components/App';
import { play, stop } from '../../src/controller/strudelEngine';
import { createExample, DRAFT_KEY, serializeProject } from '../../src/model';

vi.mock('../../src/controller/strudelEngine', () => ({
  play: vi.fn(() => Promise.resolve()),
  stop: vi.fn(),
  preview: vi.fn(() => Promise.resolve()),
  getCycle: vi.fn(() => null),
}));
beforeEach(() => {
  vi.clearAllMocks();
});
const trackMenu = (name: string) => userEvent.click(screen.getByRole('button', { name: 'Track actions for ' + name }));
const add = () => userEvent.click(screen.getByRole('button', { name: 'Add Drum Kit track' }));

it('F5: first-visit guide is dismissible, remembered and reopenable', async () => {
  render(<App />);
  expect(screen.getByRole('region', { name: 'Getting started' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss guide' }));
  expect(screen.queryByRole('region', { name: 'Getting started' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Help / getting started' }));
  expect(screen.getByRole('region', { name: 'Getting started' })).toBeVisible();
});
it('F22/N4: rename, duplicate, reorder, delete, undo and redo preserve the composition', async () => {
  render(<App />);
  await add();
  await trackMenu('Drums');
  await userEvent.click(screen.getByRole('button', { name: 'Rename Drums' }));
  const input = screen.getByRole('textbox', { name: 'New name for Drums' });
  await userEvent.clear(input);
  await userEvent.type(input, 'Beat{Enter}');
  await trackMenu('Beat');
  await userEvent.click(screen.getByRole('button', { name: 'Duplicate Beat' }));
  expect(screen.getAllByTestId('track')).toHaveLength(2);
  await trackMenu('Beat copy');
  await userEvent.click(screen.getByRole('button', { name: 'Move Beat copy up' }));
  expect(screen.getAllByTestId('track')[0]).toHaveTextContent('Beat copy');
  await trackMenu('Beat copy');
  await userEvent.click(screen.getByRole('button', { name: 'Delete Beat copy' }));
  expect(screen.getAllByTestId('track')).toHaveLength(1);
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getAllByTestId('track')).toHaveLength(2);
  await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
  expect(screen.getAllByTestId('track')).toHaveLength(1);
});
it('F14/F16: saves the draft and restores its model after remounting', async () => {
  const first = render(<App />);
  await add();
  await userEvent.click(screen.getByRole('button', { name: 'Kick step 1' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(screen.getByRole('status', { name: 'Draft status' })).toHaveTextContent('Draft saved');
  expect(localStorage.getItem(DRAFT_KEY)).toContain('"format": "strudel-sous"');
  first.unmount();
  render(<App />);
  expect(screen.getAllByTestId('track')).toHaveLength(1);
  expect(screen.getByTestId('generated-code')).toHaveTextContent('bd');
});
it('N1/C5: malformed import preserves the existing workspace', async () => {
  render(<App />);
  await add();
  const file = new File(['bad'], 'bad.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: () => Promise.resolve('bad') });
  await userEvent.upload(screen.getByLabelText('Import composition file'), file);
  expect(await screen.findByRole('alert')).toHaveTextContent('Import failed');
  expect(screen.getAllByTestId('track')).toHaveLength(1);
});
it('N1: validated import requires confirmation and Cancel keeps the original', async () => {
  render(<App />);
  await add();
  const raw = serializeProject(createExample());
  const file = new File([raw], 'song.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: () => Promise.resolve(raw) });
  await userEvent.upload(screen.getByLabelText('Import composition file'), file);
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(screen.getAllByTestId('track')).toHaveLength(1);
});
it('N3: Stop during loading cannot be undone by late async completion', async () => {
  let resolve!: () => void;
  vi.mocked(play).mockImplementationOnce(
    () =>
      new Promise<void>((yes) => {
        resolve = yes;
      }),
  );
  render(<App />);
  await userEvent.click(screen.getByRole('button', { name: 'Play' }));
  expect(screen.getByText('Loading audio…')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  await act(async () => resolve());
  expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(stop).toHaveBeenCalled();
});
it('F15: unsaved edits prevent unload, and saving removes the warning', async () => {
  render(<App />);
  await add();
  const first = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(first);
  expect(first.defaultPrevented).toBe(true);
  await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  const saved = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(saved);
  expect(saved.defaultPrevented).toBe(false);
});
it('C5/I6: save failure gives feedback and retains the current tracks', async () => {
  render(<App />);
  await add();
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error('quota full');
  });
  await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Draft could not be saved');
  expect(screen.getAllByTestId('track')).toHaveLength(1);
  spy.mockRestore();
});
it('F9: replacing a drum row changes its sample expression and keeps the rhythm', async () => {
  render(<App />);
  await add();
  await userEvent.click(screen.getByRole('button', { name: 'Remove Snare row' }));
  await userEvent.click(screen.getByRole('button', { name: 'Kick step 1' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Kick sound' }), { target: { value: 'sd' } });
  expect(screen.getByTestId('generated-code')).toHaveTextContent('sd');
  expect(screen.getByRole('button', { name: 'Snare step 1' })).toHaveAttribute('aria-pressed', 'true');
});
