import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import App from '../../src/components/App';

vi.mock('../../src/controller/strudelEngine', () => ({
  play: vi.fn(() => Promise.resolve()),
  stop: vi.fn(),
  preview: vi.fn(() => Promise.resolve()),
  getCycle: vi.fn(() => null),
}));
beforeEach(() => render(<App />));
const add = (name: string) => userEvent.click(screen.getByRole('button', { name: 'Add ' + name + ' track' }));

it('GUI1: search reveals collapsed sounds, handles no results and can be cleared', async () => {
  const shelf = screen.getByRole('complementary', { name: 'Instruments' });
  const strings = within(shelf).getByRole('region', { name: 'Strings' });
  expect(within(strings).getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search instruments' }), 'guitar');
  expect(screen.getByRole('button', { name: 'Add Guitar track' })).toBeVisible();
  await add('Guitar');
  expect(screen.getAllByTestId('track')).toHaveLength(1);
  await userEvent.clear(screen.getByRole('searchbox', { name: 'Search instruments' }));
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search instruments' }), 'zzzz');
  expect(screen.getByText('No sounds found')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Clear instrument search' }));
  expect(screen.getByRole('button', { name: 'Add Drum Kit track' })).toBeVisible();
});

it('GUI2: project disclosure supports arrows, Escape and focus return', async () => {
  const trigger = screen.getByRole('button', { name: 'Project actions' });
  trigger.focus();
  await userEvent.keyboard('{ArrowDown}');
  const popup = screen.getByRole('group', { name: 'Project actions options' });
  const buttons = within(popup).getAllByRole('button');
  expect(buttons[0]).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  expect(buttons[1]).toHaveFocus();
  await userEvent.keyboard('{Home}');
  expect(buttons[0]).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole('group', { name: 'Project actions options' })).toBeNull();
});

it('GUI3: contextual beat guidance points to the real Kick cells and removes highlights when dismissed', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Next tip' }));
  await userEvent.click(screen.getByRole('button', { name: 'Add a drum kit' }));
  for (const step of [1, 9]) {
    const cell = screen.getByRole('button', { name: 'Kick step ' + step });
    expect(cell).toHaveAttribute('data-guided', 'true');
    expect(cell).toHaveAccessibleDescription(/Four steps make a beat/);
    await userEvent.click(cell);
    expect(cell).toHaveAttribute('aria-pressed', 'true');
  }
  expect(screen.getByText('Editing bar', { exact: false })).toHaveTextContent('Editing bar 1 of 1');
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss guide' }));
  expect(screen.getByRole('button', { name: 'Kick step 1' })).not.toHaveAttribute('data-guided', 'true');
});

it('GUI4: all 16 steps are numbered and extending the loop explains repetition', async () => {
  await add('Drum Kit');
  const ruler = document.querySelector('.ruler')!;
  expect([...ruler.querySelectorAll('span')].map((x) => x.textContent)).toEqual(
    Array.from({ length: 16 }, (_, i) => String(i + 1)),
  );
  expect(screen.getByTitle(/Lengthening repeats/)).toBeVisible();
});

it('GUI5: synth dials retain the real 0 to 8 half-step values', async () => {
  await add('Synth Bass');
  for (const label of ['Grit (FM)', 'Wobble (vibrato)']) {
    const slider = screen.getByRole('slider', { name: label });
    expect(slider).toHaveAttribute('min', '0');
    expect(slider).toHaveAttribute('max', '8');
    expect(slider).toHaveAttribute('step', '0.5');
    fireEvent.change(slider, { target: { value: '3.5' } });
    expect(slider.closest('label')).toHaveTextContent('3.5');
  }
});

it('GUI6: every piano key shows its pitch and distinguishes shortcut and click keys', async () => {
  await add('Synth Bass');
  const keys = [...document.querySelectorAll('.kb button')];
  expect(keys.length).toBeGreaterThan(20);
  for (const key of keys) expect(key.querySelector('.pitch')?.textContent).toMatch(/^[A-G]/);
  expect(document.querySelectorAll('.kb kbd').length).toBeGreaterThan(0);
  expect(document.querySelectorAll('.kb .mouse-key').length).toBeGreaterThan(0);
});

it('GUI7: section guidance states copy, reuse and shared-pattern behavior', async () => {
  await userEvent.click(screen.getByText('How sections work'));
  expect(screen.getByText(/creates a separate section with the same length/)).toBeVisible();
  expect(screen.getByText(/Track notes and drum patterns are shared/)).toBeVisible();
});

it('GUI8: code wrapping changes presentation without changing the program', async () => {
  await add('Drum Kit');
  await userEvent.click(screen.getByRole('button', { name: 'Kick step 1' }));
  const code = screen.getByTestId('generated-code'),
    original = code.textContent;
  await userEvent.click(screen.getByRole('checkbox', { name: 'Wrap lines' }));
  expect(code).toHaveClass('wrap-code');
  expect(code.textContent).toBe(original);
});
