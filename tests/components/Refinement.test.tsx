import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import App from '../../src/components/App';
import { createExample, serializeProject } from '../../src/model';
import { preview } from '../../src/controller/strudelEngine';
vi.mock('../../src/controller/strudelEngine', () => ({
  play: vi.fn(() => Promise.resolve()),
  stop: vi.fn(),
  preview: vi.fn(() => Promise.resolve()),
  getCycle: vi.fn(() => null),
}));
beforeEach(() => {
  vi.clearAllMocks();
  render(<App />);
});
const add = (name = 'Drum Kit') => userEvent.click(screen.getByRole('button', { name: 'Add ' + name + ' track' }));
const count = () => screen.getByRole('status', { name: 'Track count' });
const options = (name: string) => userEvent.click(screen.getByRole('button', { name: 'Track actions for ' + name }));
const code = () => screen.getByTestId('generated-code').textContent;

it('GUI-R03/R04: sound and variation headings explain sample selection without changing rhythm', async () => {
  await add();
  expect(screen.getByText('Drum type')).toBeVisible();
  const sample = screen.getByText('Sample', { exact: true });
  expect(sample).toHaveAccessibleDescription(/sound variation of the same drum/);
  await userEvent.click(sample);
  expect(screen.getByRole('tooltip')).toBeVisible();
  await userEvent.click(sample);
  await userEvent.click(screen.getByRole('button', { name: 'Kick step 1' }));
  const before = code();
  await userEvent.click(screen.getByRole('button', { name: 'Kick sample up' }));
  expect(screen.getByRole('group', { name: 'Kick sample' })).toHaveTextContent('2');
  expect(screen.getByRole('button', { name: 'Kick step 1' })).toHaveAttribute('aria-pressed', 'true');
  expect(code()).not.toBe(before);
  expect(code()).toContain('bd:1');
  expect(preview).toHaveBeenCalled();
});

it('GUI-R05: single, multiple and unavailable drum samples have distinct controls', async () => {
  await add();
  expect(screen.getByText('Single sound')).toBeVisible();
  expect(screen.queryByRole('group', { name: 'Closed hi-hat sample' })).toBeNull();
  expect(screen.getByRole('group', { name: 'Kick sample' })).toBeVisible();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Drums kit' }), 'AJKPercusyn');
  expect(screen.getAllByText('not in kit').length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: 'Closed hi-hat step 1' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Kick step 1' })).toBeEnabled();
});

it('GUI-R08/R10: no redundant navigation or fixed meter is displayed; musical timing is retained', () => {
  expect(screen.getByRole('heading', { name: 'Strudel Sous' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Workspace' })).toBeNull();
  expect(screen.queryByText('4/4')).toBeNull();
  expect(count()).toHaveTextContent('0 tracks');
  expect(code()).toContain('setcpm(110/4)');
});

it('GUI-R09: Clear belongs to the transport and keeps cancel, focus, Undo and name/tempo safeguards', async () => {
  const transport = screen.getByRole('region', { name: 'Playback controls' });
  const clear = within(transport).getByRole('button', { name: 'Clear workspace' });
  expect(clear).toBeDisabled();
  await add();
  await userEvent.click(screen.getByRole('button', { name: 'Project actions' }));
  expect(
    within(screen.getByRole('group', { name: 'Project actions options' })).queryByRole('button', {
      name: /Clear workspace/,
    }),
  ).toBeNull();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(clear);
  const cancel = screen.getByRole('button', { name: 'Cancel' });
  expect(cancel).toHaveFocus();
  await userEvent.click(cancel);
  expect(clear).toHaveFocus();
  expect(count()).toHaveTextContent('1 track');
  await userEvent.click(clear);
  await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
  expect(count()).toHaveTextContent('0 tracks');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus());
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(count()).toHaveTextContent('1 track');
});

it('GUI-R10: count follows duplicate, deletion, import, clear and history without a separate counter', async () => {
  await add();
  await options('Drums');
  await userEvent.click(screen.getByRole('button', { name: 'Duplicate Drums' }));
  expect(count()).toHaveTextContent('2 tracks');
  await options('Drums copy');
  await userEvent.click(screen.getByRole('button', { name: 'Delete Drums copy' }));
  expect(count()).toHaveTextContent('1 track');
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(count()).toHaveTextContent('2 tracks');
  await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
  expect(count()).toHaveTextContent('1 track');
  const raw = serializeProject(createExample()),
    file = new File([raw], 'composition.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: () => Promise.resolve(raw) });
  await userEvent.upload(screen.getByLabelText('Import composition file'), file);
  await userEvent.click(await screen.findByRole('button', { name: 'Open composition' }));
  expect(count()).toHaveTextContent('3 tracks');
});

it('GUI-R11: visible options affordance keeps named actions for drums and pitched tracks', async () => {
  for (const instrument of ['Drum Kit', 'Grand Piano', 'Synth Bass']) {
    await add(instrument);
    const name = instrument === 'Drum Kit' ? 'Drums' : instrument;
    const trigger = screen.getByRole('button', { name: 'Track actions for ' + name });
    expect(trigger).toHaveAttribute('title', 'Track options');
    await userEvent.click(trigger);
    expect(screen.getByRole('button', { name: 'Rename ' + name })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
  }
});

it('GUI-R12/R13: participation and whole-song instructions remain distinct and visible', async () => {
  await add();
  expect(screen.getByText('Select a track to open its editor')).toBeVisible();
  expect(screen.getByText('Mute / Solo apply to the whole song.')).toBeVisible();
  expect(screen.getByText('Plays in this bar')).toBeVisible();
  expect(screen.getByText('Sits out')).toBeVisible();
  const bar = screen.getByRole('button', { name: 'Drums in bar 1' });
  fireEvent.click(bar);
  expect(bar).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('button', { name: 'Mute Drums' })).toHaveAttribute('aria-pressed', 'false');
});
