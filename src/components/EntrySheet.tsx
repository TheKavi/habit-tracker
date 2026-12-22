import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import {
  Habit,
  MONTHS,
  TOTAL_WEEKS,
  WEEK_TO_MONTH,
  getWeeklyStatus,
  isMaxHabit,
  isNumericHabit,
} from '../data/habits';
import { clampWeek, getWeekRangeText } from '../utils/dates';
import { WeekRecord } from '../utils/storage';

export type SheetState =
  | { mode: 'cell'; habitId: string; weekIdx: number }
  | { mode: 'week'; weekIdx: number }
  | null;

interface EntrySheetProps {
  habits: Habit[];
  sheet: SheetState;
  weekRecord: WeekRecord;
  onClose: () => void;
  onChangeWeek: (nextWeekIdx: number) => void;
  onSetValue: (weekIdx: number, key: string, value: number | undefined) => void;
}

function HabitEntryCard({
  habit,
  weekIdx,
  weekRecord,
  autoCloseOnSelect,
  onSetValue,
  onClose,
}: {
  habit: Habit;
  weekIdx: number;
  weekRecord: WeekRecord;
  autoCloseOnSelect: boolean;
  onSetValue: (weekIdx: number, key: string, value: number | undefined) => void;
  onClose: () => void;
}) {
  const val = weekRecord[habit.id];
  const numericStatus = isNumericHabit(habit) ? getWeeklyStatus(habit, val) : '';

  return (
    <section className="habit-card" style={{ '--c': habit.color } as React.CSSProperties}>
      <div className="t">
        <b>
          {habit.emoji} {habit.name}
        </b>
        <small>
          {isNumericHabit(habit)
            ? `goal ${isMaxHabit(habit) ? '≤' : '≥'} ${habit.goal} ${habit.unit || 'h'}`
            : habit.kind === 'sc'
            ? `clean days · goal ${habit.goal}`
            : `goal ${habit.goal} days`}
        </small>
      </div>

      {isNumericHabit(habit) ? (
        <div className="row2" style={{ marginTop: 0 }}>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder={habit.unit || 'hours'}
            value={val === undefined ? '' : val}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onSetValue(weekIdx, habit.id, Number.isNaN(parsed) ? undefined : Math.max(0, parsed));
            }}
            aria-label={`${habit.name} this week`}
          />
          <span>
            {habit.unit || 'hours'} this week
            {numericStatus && (
              <>
                {' · '}
                <span className={`badge ${numericStatus}`}>
                  {numericStatus === 'ok'
                    ? 'goal met'
                    : numericStatus === 'mid'
                    ? 'close'
                    : 'off goal'}
                </span>
              </>
            )}
          </span>
        </div>
      ) : (
        <>
          <div className="chips">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
              const active = val === n;
              const status = active ? getWeeklyStatus(habit, n) : '';
              return (
                <button
                  key={n}
                  type="button"
                  className={active ? `on ${status}` : ''}
                  aria-pressed={active}
                  onClick={() => {
                    onSetValue(weekIdx, habit.id, active ? undefined : n);
                    if (autoCloseOnSelect && habit.kind === 'standard') {
                      onClose();
                    }
                  }}
                >
                  {n}
                </button>
              );
            })}
          </div>

          {habit.kind === 'sc' && (
            <div className="row2">
              <span>Times I did it</span>
              <div className="stepper">
                <button
                  type="button"
                  aria-label="Fewer times"
                  onClick={() => {
                    const next = (weekRecord.sct ?? 0) - 1;
                    onSetValue(weekIdx, 'sct', next < 0 ? undefined : next);
                  }}
                >
                  <Minus size={16} />
                </button>
                <output>{weekRecord.sct === undefined ? '–' : weekRecord.sct}</output>
                <button
                  type="button"
                  aria-label="More times"
                  onClick={() => {
                    const next = (weekRecord.sct ?? 0) + 1;
                    onSetValue(weekIdx, 'sct', next);
                  }}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function EntrySheet({
  habits,
  sheet,
  weekRecord,
  onClose,
  onChangeWeek,
  onSetValue,
}: EntrySheetProps) {
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, onClose]);

  if (!sheet) return null;

  const { weekIdx } = sheet;
  const habitsToShow =
    sheet.mode === 'cell'
      ? habits.filter((h) => h.id === sheet.habitId)
      : habits;

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Edit Week ${weekIdx + 1}`}
    >
      <div className="sheet-panel">
        <div className="sheet-nav">
          {sheet.mode === 'week' ? (
            <button
              type="button"
              className="arrow"
              aria-label="Previous week"
              disabled={weekIdx <= 0}
              onClick={() => onChangeWeek(clampWeek(weekIdx - 1))}
            >
              <ChevronLeft size={20} />
            </button>
          ) : (
            <div style={{ width: 42 }} />
          )}

          <div className="lbl">
            <b>{getWeekRangeText(weekIdx)}</b>
            <span>
              Week {weekIdx + 1} · counts in {MONTHS[WEEK_TO_MONTH[weekIdx]]}
            </span>
          </div>

          {sheet.mode === 'week' ? (
            <button
              type="button"
              className="arrow"
              aria-label="Next week"
              disabled={weekIdx >= TOTAL_WEEKS - 1}
              onClick={() => onChangeWeek(clampWeek(weekIdx + 1))}
            >
              <ChevronRight size={20} />
            </button>
          ) : (
            <button type="button" className="arrow" aria-label="Close" onClick={onClose}>
              <X size={18} />
            </button>
          )}
        </div>

        {habitsToShow.map((h) => (
          <HabitEntryCard
            key={h.id}
            habit={h}
            weekIdx={weekIdx}
            weekRecord={weekRecord}
            autoCloseOnSelect={sheet.mode === 'cell'}
            onSetValue={onSetValue}
            onClose={onClose}
          />
        ))}

        <div className="btn-row" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
