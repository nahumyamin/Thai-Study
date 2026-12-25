import { Button } from '@/components/ui/button';
import { useMistakes } from '@/lib/mistakes.js';
import { useStored } from '@/lib/storage.js';
import { PATHS } from '../data/pathways.js';

// One suggestion, with the reason for it. Weak spots first, then the path.
export default function SuggestedNext({ showPage }) {
  const [off, setOff] = useStored('thai-study-suggestions-off', false);
  const { mistakes } = useMistakes();
  const [goal] = useStored('thai-study-path-goal', 'read');
  const [level] = useStored('thai-study-path-level', null);
  const [done] = useStored('thai-study-path-done', []);

  const byPattern = {};
  mistakes.forEach(m => { byPattern[m.pattern] = (byPattern[m.pattern] ?? 0) + 1; });
  const [pattern, count] = Object.entries(byPattern).sort((a, b) => b[1] - a[1])[0] ?? [];
  const step = level && PATHS[goal]?.[level]?.find(s => !done.includes(`${goal}/${level}/${s.id}`));

  const next = count >= 3
    ? { title: `Retry your ${pattern.toLowerCase()} mistakes`, why: `${count} are waiting in your notebook, more than for any other pattern.`, page: 'mistakes', button: 'Open notebook' }
    : step
      ? { title: step.title, why: `Next on your path. ${step.why}`, page: step.page, opts: step.opts, button: 'Start' }
      : { title: 'Find a starting point', why: 'Pick a goal and level, or take a short self-check, and get a suggested order.', page: 'pathways', button: 'See learning paths' };

  return (
    <section aria-labelledby="next-heading">
      <h2 id="next-heading" className="text-2xl font-serif mb-1">Suggested next</h2>
      {off ? (
        <p className="text-base text-muted-foreground">
          Suggestions are off. <button type="button" className="underline underline-offset-4 cursor-pointer py-1" onClick={() => setOff(false)}>Turn them on</button>
        </p>
      ) : (
        <>
          <p className="text-lg font-semibold mt-3">{next.title}</p>
          <p className="text-base text-muted-foreground mb-4">{next.why}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="lg" className="min-h-11" onClick={() => showPage(next.page, next.opts)}>{next.button}</Button>
            <Button variant="ghost" className="min-h-11" onClick={() => setOff(true)}>Turn off suggestions</Button>
          </div>
        </>
      )}
    </section>
  );
}
