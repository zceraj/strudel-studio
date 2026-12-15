import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
export default function ActionMenu({
  label,
  children,
  compact = false,
  text = 'Project',
}: {
  label: string;
  children: ReactNode;
  compact?: boolean;
  text?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null),
    popup = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const box = trigger.current?.getBoundingClientRect(),
        panel = popup.current;
      if (!box || !panel) return;
      panel.style.right = Math.max(12, window.innerWidth - box.right) + 'px';
      panel.style.top = Math.max(12, Math.min(box.bottom + 8, window.innerHeight - panel.offsetHeight - 12)) + 'px';
    };
    place();
    popup.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node) && !popup.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
    const items = [...(popup.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    if (!items.length || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? items.length - 1
          : (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  };
  return (
    <div className={'action-menu' + (compact ? ' compact' : '')} ref={root} data-no-musical-typing onKeyDown={keys}>
      <button
        ref={trigger}
        type="button"
        className="btn menu-trigger"
        aria-label={label}
        title={compact ? 'Track options' : 'Project actions'}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Icon name={compact ? 'more' : 'folder'} />
        {!compact && <span>{text}</span>}
        {!compact && <Icon name="chevron" className={open ? 'turned' : ''} />}
      </button>
      {open &&
        createPortal(
          <div
            ref={popup}
            id={id}
            className="menu-popup"
            role="group"
            aria-label={label + ' options'}
            data-no-musical-typing
            onKeyDown={keys}
            onBlur={(e) => {
              if (
                !e.currentTarget.contains(e.relatedTarget as Node | null) &&
                !root.current?.contains(e.relatedTarget as Node | null)
              )
                setOpen(false);
            }}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) close();
            }}
          >
            {children}
          </div>,
          document.body,
        )}
    </div>
  );
}
