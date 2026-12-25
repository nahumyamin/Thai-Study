import { CircleCheck, CircleX, CircleMinus } from 'lucide-react';
import { cn } from '@/lib/utils';

const KIND = {
  correct: { Icon: CircleCheck, title: 'Correct', box: 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40', head: 'text-emerald-800 dark:text-emerald-300' },
  wrong:   { Icon: CircleX, title: 'Incorrect', box: 'border-rose-600 bg-rose-50 dark:bg-rose-950/40', head: 'text-rose-800 dark:text-rose-300' },
  skipped: { Icon: CircleMinus, title: 'Skipped', box: 'border-zinc-500 bg-muted', head: 'text-foreground' },
};

/**
 * The verdict after an answer: icon + word + explanation, announced to screen
 * readers. Colour only reinforces what the text already says.
 */
export default function AnswerFeedback({ kind, title, children, className }) {
  const { Icon, title: fallback, box, head } = KIND[kind];
  return (
    <div role="status" aria-live="polite" className={cn('rounded-lg border-l-4 p-4 my-4 text-left', box, className)}>
      <p className={cn('flex items-center gap-2 font-semibold text-base', head)}>
        <Icon className="size-5 shrink-0" aria-hidden />
        {title ?? fallback}
      </p>
      {children && <div className="mt-2 text-sm leading-relaxed text-foreground space-y-1.5">{children}</div>}
    </div>
  );
}
