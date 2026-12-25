import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function StarButton({ starred, onToggle, onDark, word }) {
  return (
    <button
      type="button"
      aria-pressed={starred}
      aria-label={`${word}: ${starred ? 'remove from' : 'add to'} My List`}
      title={starred ? 'Remove from My List' : 'Add to My List'}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full cursor-pointer transition-colors',
        onDark ? 'text-zinc-100 hover:bg-white/10' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        starred && (onDark ? 'text-amber-300' : 'text-amber-700 dark:text-amber-300'),
      )}
    >
      {/* Filled when starred, outline when not: shape, not only colour */}
      <Star className="size-5" fill={starred ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
