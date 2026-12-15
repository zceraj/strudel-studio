import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import NavBar from '../../src/components/NavBar';

it('spins the logo once when it is pressed, keeping the app name as the heading', async () => {
  render(<NavBar />);
  expect(screen.getByRole('heading', { name: 'Strudel Sous' })).toBeVisible();
  const logo = screen.getByRole('button', { name: 'Spin the logo' });
  await userEvent.click(logo);
  expect(logo).toHaveClass('spinning');
  fireEvent.animationEnd(logo);
  expect(logo).not.toHaveClass('spinning');
});
