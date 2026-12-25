import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Multiple-choice option shared by every exercise.
 * state: 'idle' | 'correct' | 'wrong' | 'other' (answered, neither picked nor right)
 * `picked` marks the learner's own choice, also when it was right.
 */
export default function ChoiceButton({ children, state = 'idle', picked = false, className, ...props }) {
  const answered = state !== 'idle';
  const tag = state === 'correct' ? (picked ? 'Your answer · correct' : 'Correct answer')
    : state === 'wrong' ? 'Your answer · incorrect' : null;
  return (
    <button
      type="button"
      // aria-disabled instead of disabled: keeps focus where the learner left it
      aria-disabled={answered || undefined}
      data-state={state}
      className={cn(
        'relative w-full min-h-14 rounded-lg border-2 px-3 py-3 text-center transition-colors',
        'flex flex-col items-center justify-center gap-1',
        state === 'idle' && 'border-border bg-card hover:border-primary hover:bg-accent cursor-pointer',
        state === 'correct' && 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100 cursor-default',
        state === 'wrong' && 'border-dashed border-rose-600 bg-rose-50 text-rose-950 dark:bg-rose-950/50 dark:text-rose-100 cursor-default',
        state === 'other' && 'border-border bg-muted text-muted-foreground cursor-default',
        className,
      )}
      {...props}
    >
      <span className="leading-snug">{children}</span>
      {tag && (
        <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold">
          {state === 'correct' ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
          {tag}
        </span>
      )}
    </button>
  );
}
