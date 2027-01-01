import { ReactNode, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from 'lucide-react';
import { Habit, MONTHS } from '../data/habits';
import { formatShortDate } from '../utils/dates';
import { toDateKey } from '../utils/dayStorage';
import {
  Metrics,
  Totals,
  WEEKDAYS,
  addDays,
  daysBetween,
  getMonday,
} from '../utils/metrics';
import {
  EmptyHabits,
  HabitIcon,
  PageHeader,
  STATE_LABEL,
  Segmented,
  StateMark,
  habitColor,
} from './ui';

export type StatsMode = 'week' | 'month' | 'history';
type HistoryMode = 'weeks' | 'months';

interface StatsViewProps {
  habits: Habit[];
  metrics: Metrics;
  mode: StatsMode;
  onModeChange: (mode: StatsMode) => void;
  weeksTable: ReactNode;
  monthsTable: ReactNode;
  onSelectHabit: (habitId: string) => void;
  onOpenDay: (dateKey: string) => void;
  onOpenAddHabit: () => void;
}

const MODES = [
  ['week', 'Week'],
  ['month', 'Month'],
  ['history', 'History'],
] as const;

const HISTORY_MODES = [
  ['weeks', 'By week'],
  ['months', 'By month'],
] as const;

const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const FULL_DAYS = [
  'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays',
];

function PeriodNav({
  label,
  sub,
  canPrev,
  canNext,
  onMove,
  unit,
}: {
  label: string;
  sub: string;
  canPrev: boolean;
  canNext: boolean;
  onMove: (delta: number) => void;
  unit: string;
}) {
  return (
    <div className="period-nav">
      <button
        type="button"
        className="icon-btn"
        disabled={!canPrev}
        onClick={() => onMove(-1)}
        aria-label={`Previous ${unit}`}
      >
        <ChevronLeft size={22} />
      </button>
      <div aria-live="polite">
        <b>{label}</b>
        <span>{sub}</span>
      </div>
      <button
        type="button"
        className="icon-btn"
        disabled={!canNext}
        onClick={() => onMove(1)}
        aria-label={`Next ${unit}`}
      >
        <ChevronRight size={22} />
      </button>
    </div>
  );
}

/**
 * Days to score. Today is left out while it still has open habits, otherwise every
 * morning would look like a decline. If today is all there is, it is used as is.
 */
function getScoredDays(metrics: Metrics, elapsed: Date[]): { days: Date[]; todayOpen: boolean } {
  const todayOpen = elapsed.some(
    (d) => toDateKey(d) === metrics.todayKey && metrics.totals([d]).pending > 0
  );
  const finished = todayOpen ? elapsed.slice(0, -1) : elapsed;
  const hasFinished = metrics.totals(finished).total > 0;
  return { days: hasFinished ? finished : elapsed, todayOpen: todayOpen && hasFinished };
}

const TODAY_OPEN_NOTE = 'Today is added when it is over or fully marked.';

function Trend({ now, before, unit }: { now: Totals; before: Totals; unit: string }) {
  if (now.pct === null || before.pct === null) {
    return <div className="trend same">No earlier {unit} to compare</div>;
  }
  const diff = now.pct - before.pct;
  const kind = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : ArrowRight;
  return (
    <div className={`trend ${kind}`}>
      <Icon size={17} strokeWidth={2.5} />
      {diff === 0
        ? `Same as the previous ${unit}`
        : `${diff > 0 ? 'Up' : 'Down'} ${Math.abs(diff)} points from ${before.pct}%`}
    </div>
  );
}

function StatTile({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="stat-tile">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

interface Bar {
  label: string;
  now: Totals;
  before?: Totals;
  future?: boolean;
  caption: string;
}

/** Seven columns, Monday to Sunday. Tap or hover a column to read its numbers. */
function WeekBars({ bars, summary }: { bars: Bar[]; summary: string }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <>
      <div className="week-bars" onMouseLeave={() => setActive(null)}>
        {bars.map((b, i) => (
          <button
            key={b.label}
            type="button"
            className={`week-bar ${active === i ? 'active' : ''}`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(i)}
            aria-label={b.caption}
          >
            <span className="week-bar-val">{b.now.pct !== null && !b.future ? `${b.now.pct}%` : ''}</span>
            <span className="week-bar-plot">
              {b.before && <i className="before" style={{ height: `${b.before.pct ?? 0}%` }} />}
              <i className="now" style={{ height: `${b.future ? 0 : b.now.pct ?? 0}%` }} />
            </span>
            <span className="week-bar-lbl">{b.label}</span>
          </button>
        ))}
      </div>
      <p className="chart-caption" aria-live="polite">
        {active !== null ? bars[active].caption : summary}
      </p>
    </>
  );
}

function Insights({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="card">
      <h2 className="card-title">
        <Lightbulb size={18} /> Insights
      </h2>
      <ul className="insights">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function WeekReview({
  habits,
  metrics,
  onSelectHabit,
}: Pick<StatsViewProps, 'habits' | 'metrics' | 'onSelectHabit'>) {
  const [offset, setOffset] = useState(0);
  const { today, start } = metrics;
  const monday = addDays(getMonday(today), offset * 7);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  // Compare like with like: a week in progress is measured against the same days last week.
  const elapsed = dates.filter((d) => d <= today);
  const now = metrics.totals(elapsed);
  const { days: scored, todayOpen } = getScoredDays(metrics, elapsed);
  const score = metrics.totals(scored);
  const before = metrics.totals(scored.map((d) => addDays(d, -7)));

  const bars: Bar[] = dates.map((d, i) => {
    const t = metrics.totals([d]);
    const prev = metrics.totals([addDays(d, -7)]);
    const future = d > today;
    const prevText = prev.pct === null ? 'no data the week before' : `${prev.pct}% the week before`;
    return {
      label: WEEKDAYS[i],
      now: t,
      before: prev,
      future,
      caption: future
        ? `${WEEKDAYS[i]} ${formatShortDate(d)}: still to come, ${prevText}`
        : t.pct === null
        ? `${WEEKDAYS[i]} ${formatShortDate(d)}: no data, ${prevText}`
        : `${WEEKDAYS[i]} ${formatShortDate(d)}: ${t.done} of ${t.total} done, ${prevText}`,
    };
  });

  return (
    <>
      <PeriodNav
        unit="week"
        label={offset === 0 ? 'This week' : offset === -1 ? 'Last week' : plural(-offset, 'week') + ' ago'}
        sub={`${formatShortDate(monday)} – ${formatShortDate(dates[6])} ${dates[6].getFullYear()}`}
        canPrev={monday > start}
        canNext={offset < 0}
        onMove={(d) => setOffset((o) => o + d)}
      />

      <div className="card">
        <div className="headline">
          <div>
            <span className="card-label">Consistency</span>
            <b className="headline-num">{score.pct === null ? '–' : `${score.pct}%`}</b>
          </div>
          <Trend now={score} before={before} unit="week" />
        </div>
        {scored.length < 7 && (
          <p className="card-sub">
            Compared with the same days a week earlier.{todayOpen && ` ${TODAY_OPEN_NOTE}`}
          </p>
        )}
        <WeekBars key={offset} bars={bars} summary="Tap a day for its numbers" />
        <div className="chart-legend">
          <span>
            <i className="now" /> {offset === 0 ? 'This week' : 'Selected week'}
          </span>
          <span>
            <i className="before" /> Week before
          </span>
        </div>
      </div>

      <div className="stat-tiles">
        <StatTile value={now.done} label="Completed" />
        <StatTile value={now.missed} label="Missed" />
        <StatTile value={now.skipped} label="Skipped" />
      </div>

      <div className="card">
        <h2 className="card-title">Habit by habit</h2>
        <div className="week-table">
          <div className="week-table-row head" aria-hidden="true">
            <span />
            {WEEKDAYS.map((d) => (
              <span key={d}>{d[0]}</span>
            ))}
            <span />
          </div>
          {habits.map((h) => {
            const t = metrics.totals(elapsed, h);
            return (
              <button
                key={h.id}
                type="button"
                className="week-table-row"
                style={habitColor(h.color)}
                onClick={() => onSelectHabit(h.id)}
              >
                <span className="ellipsis">
                  {h.emoji} {h.name}
                </span>
                {dates.map((d, i) => {
                  const s = metrics.stateOf(h, d);
                  return (
                    <StateMark key={i} state={s} title={`${WEEKDAYS[i]}: ${STATE_LABEL[s]}`} />
                  );
                })}
                <span className="num">
                  {t.done}/{t.total}
                </span>
              </button>
            );
          })}
        </div>
        <div className="state-legend" aria-hidden="true">
          {(['done', 'missed', 'skip', 'rest'] as const).map((s) => (
            <span key={s}>
              <StateMark state={s} title={STATE_LABEL[s]} /> {STATE_LABEL[s]}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

function heatLevel(pct: number | null): number {
  if (pct === null || pct === 0) return 0;
  return pct < 40 ? 1 : pct < 70 ? 2 : pct < 100 ? 3 : 4;
}

function MonthReview({
  habits,
  metrics,
  onSelectHabit,
  onOpenDay,
}: Pick<StatsViewProps, 'habits' | 'metrics' | 'onSelectHabit' | 'onOpenDay'>) {
  const [offset, setOffset] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const { today, start } = metrics;
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const dates = daysBetween(first, last);
  const elapsed = dates.filter((d) => d <= today);
  const now = metrics.totals(elapsed);

  const { days: scored, todayOpen } = getScoredDays(metrics, elapsed);
  const score = metrics.totals(scored);

  const prevFirst = new Date(first.getFullYear(), first.getMonth() - 1, 1);
  const prevLast = addDays(first, -1);
  const prevDates = daysBetween(prevFirst, prevLast);
  const before = metrics.totals(offset === 0 ? prevDates.slice(0, scored.length) : prevDates);

  const perDay = elapsed.map((d) => ({ d, t: metrics.totals([d]) }));
  const perfectDays = perDay.filter(({ t }) => t.pct === 100).length;

  const rows = habits
    .map((h) => ({
      h,
      t: metrics.totals(elapsed, h),
      streak: metrics.longestHabitStreak(h, elapsed),
    }))
    .sort((a, b) => (b.t.pct ?? -1) - (a.t.pct ?? -1));
  const topStreak = rows.reduce<(typeof rows)[number] | null>(
    (best, r) => (r.streak > (best?.streak ?? 0) ? r : best),
    null
  );

  const weekday: Bar[] = WEEKDAYS.map((label, i) => {
    const t = metrics.totals(elapsed.filter((d) => (d.getDay() + 6) % 7 === i));
    return {
      label,
      now: t,
      caption: t.pct === null ? `${FULL_DAYS[i]}: no data yet` : `${FULL_DAYS[i]}: ${t.done} of ${t.total} done`,
    };
  });

  // Only say something once there is enough data for it to mean anything.
  const insights: string[] = [];
  const rated = rows.filter((r) => r.t.total >= 3 && r.t.pct !== null);
  if (perDay.filter(({ t }) => t.total > 0).length >= 7) {
    const days = weekday
      .map((b, i) => ({ i, pct: b.now.pct }))
      .filter((x): x is { i: number; pct: number } => x.pct !== null)
      .sort((a, b) => b.pct - a.pct);
    if (days.length > 1 && days[0].pct > days[days.length - 1].pct) {
      const low = days[days.length - 1];
      insights.push(
        `${FULL_DAYS[days[0].i]} are your strongest day (${days[0].pct}%). ${FULL_DAYS[low.i]} are the hardest (${low.pct}%).`
      );
    }
  }
  if (rated.length > 1) {
    const best = rated[0];
    const worst = rated[rated.length - 1];
    if ((best.t.pct ?? 0) > 0) {
      insights.push(`${best.h.name} is your most consistent habit at ${best.t.pct}%.`);
    }
    if (worst.t.pct !== best.t.pct && (worst.t.pct ?? 0) < 60) {
      insights.push(`${worst.h.name} needs the most attention: ${worst.t.done} of ${worst.t.total} done.`);
    }
  }

  const selected = perDay.find(({ d }) => toDateKey(d) === selectedKey);

  return (
    <>
      <PeriodNav
        unit="month"
        label={FULL_MONTHS[first.getMonth()]}
        sub={String(first.getFullYear())}
        canPrev={first > start}
        canNext={offset < 0}
        onMove={(d) => {
          setOffset((o) => o + d);
          setSelectedKey(null);
        }}
      />

      <div className="card">
        <div className="headline">
          <div>
            <span className="card-label">Overall consistency</span>
            <b className="headline-num">{score.pct === null ? '–' : `${score.pct}%`}</b>
          </div>
          <Trend now={score} before={before} unit="month" />
        </div>
        {offset === 0 && scored.length < dates.length && (
          <p className="card-sub">
            Compared with the first {plural(scored.length, 'day')} of {MONTHS[prevFirst.getMonth()]}.
            {todayOpen && ` ${TODAY_OPEN_NOTE}`}
          </p>
        )}
      </div>

      <div className="stat-tiles">
        <StatTile value={now.done} label="Completed" />
        <StatTile value={perfectDays} label={perfectDays === 1 ? 'Perfect day' : 'Perfect days'} />
        <StatTile value={topStreak ? `${topStreak.streak}d` : '–'} label="Longest streak" />
      </div>
      {topStreak && (
        <p className="note tile-note">
          Longest streak this month: {topStreak.h.emoji} {topStreak.h.name}
        </p>
      )}

      <div className="card">
        <h2 className="card-title">Completion calendar</h2>
        <div className="month-cal">
          {WEEKDAYS.map((d) => (
            <span key={d} className="month-cal-head">
              {d[0]}
            </span>
          ))}
          {dates.map((d, i) => {
            const key = toDateKey(d);
            const t = metrics.totals([d]);
            const future = d > today;
            return (
              <button
                key={key}
                type="button"
                disabled={future}
                className={`month-cell heat-${future ? 0 : heatLevel(t.pct)} ${
                  key === metrics.todayKey ? 'today' : ''
                } ${key === selectedKey ? 'selected' : ''}`}
                style={i === 0 ? { gridColumnStart: ((d.getDay() + 6) % 7) + 1 } : undefined}
                onClick={() => setSelectedKey(key)}
                aria-pressed={key === selectedKey}
                aria-label={`${formatShortDate(d)}: ${t.pct === null ? 'no data' : `${t.pct}% done`}`}
              >
                {d.getDate()}
              </button>
            );
          })}
        </div>
        {selected ? (
          <div className="cal-selected" aria-live="polite">
            <span>
              <b>{formatShortDate(selected.d)}</b>{' '}
              {selected.t.pct === null
                ? 'no data'
                : `${selected.t.done} of ${selected.t.total} done (${selected.t.pct}%)`}
            </span>
            <button type="button" className="btn" onClick={() => onOpenDay(toDateKey(selected.d))}>
              Open day
            </button>
          </div>
        ) : (
          <div className="heat-legend">
            <span>0%</span>
            {[0, 1, 2, 3, 4].map((l) => (
              <i key={l} className={`heat-${l}`} />
            ))}
            <span>100%</span>
          </div>
        )}
      </div>

      <Insights items={insights} />

      <div className="card">
        <h2 className="card-title">Habit performance</h2>
        <div className="perf-list">
          {rows.map(({ h, t, streak }) => (
            <button
              key={h.id}
              type="button"
              className="perf-row"
              style={habitColor(h.color)}
              onClick={() => onSelectHabit(h.id)}
            >
              <HabitIcon habit={h} />
              <span className="perf-body">
                <span className="perf-top">
                  <span className="ellipsis">{h.name}</span>
                  <b>{t.pct === null ? '–' : `${t.pct}%`}</b>
                </span>
                <span className="perf-track">
                  <i style={{ width: `${t.pct ?? 0}%` }} />
                </span>
                <span className="perf-sub">
                  {t.done} of {t.total} done · best streak {plural(streak, 'day')}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">By day of the week</h2>
        <WeekBars key={offset} bars={weekday} summary="Average completion in this month" />
      </div>
    </>
  );
}

export function StatsView({
  habits,
  metrics,
  mode,
  onModeChange,
  weeksTable,
  monthsTable,
  onSelectHabit,
  onOpenDay,
  onOpenAddHabit,
}: StatsViewProps) {
  const [historyMode, setHistoryMode] = useState<HistoryMode>('weeks');

  return (
    <section aria-label="Statistics">
      <PageHeader title="Statistics" />
      {habits.length === 0 ? (
        <EmptyHabits text="Add a habit and your progress will show up here." onAdd={onOpenAddHabit} />
      ) : (
        <div className="stack">
          <Segmented options={MODES} value={mode} onChange={onModeChange} label="Statistics period" />
          {mode === 'week' && (
            <WeekReview habits={habits} metrics={metrics} onSelectHabit={onSelectHabit} />
          )}
          {mode === 'month' && (
            <MonthReview
              habits={habits}
              metrics={metrics}
              onSelectHabit={onSelectHabit}
              onOpenDay={onOpenDay}
            />
          )}
          {mode === 'history' && (
            <>
              <Segmented
                options={HISTORY_MODES}
                value={historyMode}
                onChange={setHistoryMode}
                label="History grouping"
              />
              {historyMode === 'weeks' ? weeksTable : monthsTable}
              <div className="legend">
                {(
                  [
                    ['ok', 'Goal met'],
                    ['mid', 'Close'],
                    ['bad', 'Below goal'],
                  ] as const
                ).map(([k, label]) => (
                  <span key={k} className="legend-item">
                    <i className={`legend-dot ${k}`} /> {label}
                  </span>
                ))}
              </div>
              {historyMode === 'weeks' && (
                <p className="note">Weeks in this table run Sunday to Saturday. Tap a cell to open the daily log.</p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
