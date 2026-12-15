import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import ThemeToggle from '../../src/components/ThemeToggle';
import { THEME_KEY } from '../../src/controller/theme';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

it('switches between light and dark mode and remembers the choice', async () => {
  localStorage.setItem(THEME_KEY, 'light');
  render(<ThemeToggle />);
  const toggle = screen.getByRole('button', { name: 'Dark mode' });
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(document.documentElement.dataset.theme).toBe('light');
  await userEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(localStorage.getItem(THEME_KEY)).toBe('dark');
});

it('starts from a saved dark choice', () => {
  localStorage.setItem(THEME_KEY, 'dark');
  render(<ThemeToggle />);
  expect(screen.getByRole('button', { name: 'Dark mode' })).toHaveAttribute('aria-pressed', 'true');
});
