import { useState, type ReactNode } from 'react';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';
import './NavBar.css';

export default function NavBar({ onHelp, children }: { onHelp?: () => void; children?: ReactNode }) {
  const [spinning, setSpinning] = useState(false);
  return (
    <header className="navbar">
      <div className="brand-group">
        <button
          type="button"
          className={'brand-spin' + (spinning ? ' spinning' : '')}
          aria-label="Spin the logo"
          onClick={() => setSpinning(true)}
          onAnimationEnd={() => setSpinning(false)}
        >
          <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
            <path
              d="M20 20c-3-4 3-8 6-4 5 6-3 13-10 8-10-7-1-21 10-16 15 7 9 28-8 26C1 32 0 10 14 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <h1 className="navbar-brand">Strudel Sous</h1>
      </div>
      <div className="header-actions">
        {children}
        {onHelp && (
          <button
            type="button"
            className="btn help-button"
            onClick={onHelp}
            title="Open the step-by-step composer guide"
          >
            <Icon name="help" />
            <span>Help / getting started</span>
          </button>
        )}
        <ThemeToggle />
      </div>
    </header>
  );
}
