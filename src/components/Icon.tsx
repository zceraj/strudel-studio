import type { CSSProperties } from 'react';

const paths = {
  trash: 'M4 6h16 M9 3h6l1 3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  search: 'm20 20-4.5-4.5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  drums: 'M4 9c0-4 16-4 16 0v8c0 4-16 4-16 0V9 M4 9c0 4 16 4 16 0 M7 2l10 4 M17 2 7 6 M8 12v6 M16 12v6',
  keys: 'M3 4h18v16H3z M7 4v9h3V4 M14 4v9h3V4 M8 14v6 M16 14v6',
  mallets: 'm5 19 8-11 m6 11L11 8 M16 4a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M12 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  strings: 'm14 10 6-7 2 2-7 6 M12 9c-7-5-12 7-6 11s13-2 8-9 M7 16h.01 M11 13h.01',
  winds: 'M6 3v12c0 9 13 7 13-1h-6v-3h8v4c0 12-18 13-18 0V3z M8 5h3 M8 8h3',
  synths: 'M2 12h3l3-8 5 16 3-8h6',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  chevron: 'm8 5 7 7-7 7',
  folder: 'M3 6h7l2 3h9v11H3V6z',
  undo: 'm9 4-6 6 6 6 M3 10h10a7 7 0 0 1 7 7',
  redo: 'm15 4 6 6-6 6 M21 10H11a7 7 0 0 0-7 7',
  close: 'm6 6 12 12 M18 6 6 18',
  help: 'M9 8a3 3 0 1 1 4 3c-1 .5-1 1-1 2 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  check: 'm5 12 4 4L19 6',
  code: 'm8 6-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18',
  note: 'M9 18V5l11-2v13 M9 7l11-2 M9 18c0 4-7 5-7 1s7-5 7-1 M20 16c0 4-7 5-7 1s7-5 7-1',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
} as const;
export type IconName = keyof typeof paths;
export default function Icon({
  name,
  className = '',
  style,
}: {
  name: IconName;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={'ui-icon ' + className}
      style={style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
