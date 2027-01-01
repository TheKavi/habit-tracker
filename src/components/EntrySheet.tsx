import { useEffect, useRef, useState } from 'react';
import { BarChart3, Check, Minus, X } from 'lucide-react';
import { Habit, MONTHS, isHHMMUnit, isMaxHabit, splitHHMM } from '../data/habits';
import { DAY_NAMES } from '../utils/dates';
import { DAY_SKIP, fromDateKey } from '../utils/dayStorage';
import { getFrequencyLabel } from '../utils/metrics';
import { BottomSheet, habitColor } from './ui';

interface EntrySheetProps {
  habit: Habit;
  dateKey: string;
  value: number | undefined;
  note: string;
  onSetValue: (value: number | undefined) => void;
  onSetNote: (note: string) => void;
  onClose: () => void;
  onViewDetails?: () => void;
}

/** Log one habit for one day: done / skip / clear, a number for measurable habits, and a note. */
export function EntrySheet({
  habit,
  dateKey,
  value,
  note,
  onSetValue,
  onSetNote,
  onClose,
  onViewDetails,
}: EntrySheetProps) {
  const logged = value !== undefined && value !== DAY_SKIP ? value : undefined;
  const isTime = isHHMMUnit(habit.unit);
  // "At most" habits are usually logged as zero, so start there; otherwise start empty.
  const initial = logged ?? (isMaxHabit(habit) ? 0 : undefined);
  const initialTime = initial === undefined ? { hh: '', mm: '' } : splitHHMM(initial);
  const [num, setNum] = useState(initial === undefined ? '' : String(initial));
  const [hh, setHh] = useState(initialTime.hh);
  const [mm, setMm] = useState(initialTime.mm);
  const [noteDraft, setNoteDraft] = useState(note);

  // Save the note once, when the sheet closes, however it closes.
  const noteRef = useRef({ draft: note, saved: note, save: onSetNote });
  noteRef.current.draft = noteDraft;
  noteRef.current.save = onSetNote;
  const flushNote = () => {
    const n = noteRef.current;
    if (n.draft !== n.saved) {
      n.saved = n.draft;
      n.save(n.draft);
    }
  };
  useEffect(() => {
    const onHide = () => flushNote();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flushNote();
    };
  }, []);

  const setAndClose = (v: number | undefined) => {
    onSetValue(v);
    onClose();
  };

  const saveNumber = () => {
    if (isTime) {
      if (hh.trim() === '' && mm.trim() === '') return setAndClose(undefined);
      const h = Math.max(0, parseInt(hh || '0', 10) || 0);
      const m = Math.max(0, parseInt(mm || '0', 10) || 0);
      return setAndClose(Math.round(((h * 60 + m) / 60) * 10000) / 10000);
    }
    if (num.trim() === '') return setAndClose(undefined);
    const parsed = parseFloat(num);
    if (Number.isNaN(parsed)) return;
    setAndClose(Math.max(0, habit.kind === 'sc' ? Math.round(parsed) : parsed));
  };

  const date = fromDateKey(dateKey);
  const isStandard = habit.kind === 'standard';

  return (
    <BottomSheet open onClose={onClose} title={`${habit.emoji} ${habit.name}`}>
      <p className="sheet-text">
        {DAY_NAMES[date.getDay()]}, {date.getDate()} {MONTHS[date.getMonth()]} ·{' '}
        {getFrequencyLabel(habit)}
      </p>

      <form
        className="sheet-form"
        style={habitColor(habit.color)}
        onSubmit={(e) => {
          e.preventDefault();
          if (!isStandard) saveNumber();
        }}
      >
        {!isStandard &&
          (isTime ? (
            <div className="entry-number">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={hh}
                onChange={(e) => setHh(e.target.value)}
                onFocus={(e) => e.target.select()}
                aria-label="Hours"
                placeholder="0"
              />
              <span>h</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                max="59"
                value={mm}
                onChange={(e) => setMm(e.target.value)}
                onFocus={(e) => e.target.select()}
                aria-label="Minutes"
                placeholder="00"
              />
              <span>m</span>
            </div>
          ) : (
            <div className="entry-number">
              <input
                type="number"
                inputMode={habit.kind === 'sc' ? 'numeric' : 'decimal'}
                step={habit.kind === 'sc' ? '1' : 'any'}
                min="0"
                value={num}
                onChange={(e) => setNum(e.target.value)}
                onFocus={(e) => e.target.select()}
                aria-label="Value"
                placeholder="0"
              />
              <span>{habit.unit === 'Time' || !habit.unit ? 'times' : habit.unit}</span>
            </div>
          ))}

        <div className="entry-actions">
          {isStandard ? (
            <button
              type="button"
              className={`entry-btn ${value === 1 ? 'active' : ''}`}
              aria-pressed={value === 1}
              onClick={() => setAndClose(1)}
            >
              <Check size={22} strokeWidth={3} /> Done
            </button>
          ) : (
            <button type="submit" className="entry-btn save">
              <Check size={22} strokeWidth={3} /> Save
            </button>
          )}
          <button
            type="button"
            className={`entry-btn ${value === DAY_SKIP ? 'active' : ''}`}
            aria-pressed={value === DAY_SKIP}
            onClick={() => setAndClose(DAY_SKIP)}
          >
            <Minus size={22} strokeWidth={3} /> Skip day
          </button>
          <button type="button" className="entry-btn" onClick={() => setAndClose(undefined)}>
            <X size={22} strokeWidth={2.5} /> {isStandard ? 'Not done' : 'Clear'}
          </button>
        </div>

        <label className="field">
          <span>Note</span>
          <textarea
            className="entry-note"
            placeholder="Add a note for this day"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
          />
        </label>

        {onViewDetails && (
          <button
            type="button"
            className="btn btn-text"
            onClick={() => {
              onClose();
              onViewDetails();
            }}
          >
            <BarChart3 size={18} /> View habit details
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
