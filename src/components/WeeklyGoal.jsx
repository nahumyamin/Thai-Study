import { Check } from 'lucide-react';
import { DAYS_KEY, WEEK_GOAL_KEY, dayKey, weekDays } from '@/lib/activity.js';
import { useStored } from '@/lib/storage.js';
import OptionGroup from '@/components/OptionGroup.jsx';
import { cn } from '@/lib/utils';

const recap = (studied, goal, answers) => {
  const did = `${studied} day${studied === 1 ? '' : 's'} studied and ${answers} answer${answers === 1 ? '' : 's'} so far this week.`;
  if (!studied) return 'A fresh week. One short session is a good start.';
  if (goal && studied >= goal) return `${did} That’s your goal. Anything more is a bonus.`;
  return did;
};

// Counts days, not streaks: a missed day costs nothing.
export default function WeeklyGoal() {
  const [goal, setGoal] = useStored(WEEK_GOAL_KEY, 0);
  const [tally] = useStored(DAYS_KEY, {});
  const today = dayKey();
  const days = weekDays().map(d => ({ key: dayKey(d), label: d.toLocaleDateString('en-US', { weekday: 'short' }), full: d.toLocaleDateString('en-US', { weekday: 'long' }) }));
  const studied = days.filter(d => d.key in tally).length;
  const answers = days.reduce((n, d) => n + (tally[d.key] ?? 0), 0);

  return (
    <section aria-labelledby="week-heading">
      <h2 id="week-heading" className="text-2xl font-serif mb-1">Your week</h2>
      <p className="text-base text-muted-foreground mb-4">{recap(studied, goal, answers)}</p>
      <ol className="flex gap-1.5 mb-5">
        {days.map(d => {
          const done = d.key in tally;
          return (
            <li key={d.key} className="flex-1 max-w-14 text-center text-sm">
              <span className={cn('flex h-10 items-center justify-center rounded-md border-2', done ? 'bg-primary border-primary text-primary-foreground' : 'border-border', d.key === today && 'border-foreground')}>
                {done && <Check className="size-5" aria-hidden />}
              </span>
              <span aria-hidden className={cn(d.key === today && 'font-semibold')}>{d.label}</span>
              <span className="sr-only">{d.full}{d.key === today ? ', today' : ''}: {done ? 'studied' : 'nothing yet'}</span>
            </li>
          );
        })}
      </ol>
      <details>
        <summary className="text-sm cursor-pointer py-1">{goal ? `Goal: ${goal} days a week` : 'Set a weekly goal (optional)'}</summary>
        <OptionGroup className="mt-3" label="Days a week" value={goal} onChange={setGoal}
          options={[{ value: 0, label: 'No goal' }, ...[2, 3, 4, 5].map(n => ({ value: n, label: `${n} days` }))]}
          hint="Counted in this browser. A day counts when you finish a round or read a passage." />
      </details>
    </section>
  );
}
