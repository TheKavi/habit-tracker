import { ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Plus, X } from 'lucide-react';
import { Habit } from '../data/habits';
import { DayState } from '../utils/metrics';
import { useBackClose } from '../utils/useBackClose';

export function habitColor(color: string): React.CSSProperties {
  return { '--c': color } as React.CSSProperties;
}

export function PageHeader({
  title,
  eyebrow,
  children,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}

export function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="btn btn-primary add-btn" onClick={onClick}>
      <Plus size={20} strokeWidth={2.5} /> Add habit
    </button>
  );
}

export function EmptyHabits({ text, onAdd }: { text: string; onAdd: () => void }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        🌱
      </div>
      <p>{text}</p>
      <AddButton onClick={onAdd} />
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ReadonlyArray<readonly [T, string]>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          className={value === key ? 'active' : ''}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function ProgressRing({
  pct,
  size,
  stroke,
  children,
}: {
  pct: number;
  size: number;
  stroke: number;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        {pct > 0 && (
          <circle
            className="ring-fill"
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            strokeDasharray={len}
            strokeDashoffset={len * (1 - Math.min(100, pct) / 100)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <span className="ring-label">{children}</span>
    </span>
  );
}

export function HabitIcon({ habit }: { habit: Habit }) {
  return (
    <span className="habit-icon" style={habitColor(habit.color)} aria-hidden="true">
      {habit.emoji}
    </span>
  );
}

export const STATE_LABEL: Record<DayState, string> = {
  done: 'done',
  missed: 'missed',
  skip: 'skipped',
  pending: 'to do',
  rest: 'day off',
  none: 'not tracked',
};

/** Small square used in every per-habit week row. Shape and icon carry the state, not just color. */
export function StateMark({ state, title }: { state: DayState; title: string }) {
  return (
    <span className={`state-mark ${state}`} role="img" aria-label={title} title={title}>
      {state === 'done' && <Check size={13} strokeWidth={3.5} />}
      {state === 'missed' && <X size={12} strokeWidth={3} />}
      {state === 'skip' && <Minus size={12} strokeWidth={3} />}
    </span>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
}) {
  useBackClose(open, onClose);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    if (!panelRef.current?.contains(previous)) panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input, textarea, summary'
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        ref={panelRef}
        tabIndex={-1}
      >
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmSheet({
  open,
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      <p className="sheet-text">{text}</p>
      <div className="sheet-actions">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </BottomSheet>
  );
}
