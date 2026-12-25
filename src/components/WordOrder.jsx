import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Reorderable word chips. Three equivalent ways to move a word:
 *  - drag it (mouse)
 *  - tap it, then tap where it should go, or use the Move buttons (touch)
 *  - Tab to it, Enter to pick it up, arrow keys to move, Enter to drop
 */
export default function WordOrder({ words, onChange, disabled }) {
  const [held, setHeld] = useState(null);
  const [over, setOver] = useState(null);
  const [message, setMessage] = useState('');
  const refs = useRef([]);

  const move = (from, to, keepHeld = true) => {
    if (from === null || to < 0 || to >= words.length || from === to) return;
    const next = [...words];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
    setHeld(keepHeld ? to : null);
    setMessage(`${item} moved to position ${to + 1} of ${words.length}`);
    if (keepHeld) requestAnimationFrame(() => refs.current[to]?.focus());
  };

  const press = (i) => {
    if (disabled) return;
    if (held === null) {
      setHeld(i);
      setMessage(`${words[i]} picked up, position ${i + 1} of ${words.length}. Use the arrow keys to move it.`);
    } else if (held === i) {
      setHeld(null);
      setMessage(`${words[i]} placed at position ${i + 1}`);
    } else {
      move(held, i, false);
    }
  };

  const onKeyDown = (e, i) => {
    if (disabled || held !== i) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(i, i - 1); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(i, i + 1); }
    else if (e.key === 'Escape') setHeld(null);
  };

  return (
    <div>
      <ol className="flex flex-wrap gap-2 min-h-12" aria-label="Words, in their current order">
        {words.map((w, i) => (
          <li key={`${w}-${i}`}>
            <button
              type="button"
              lang="th"
              ref={el => { refs.current[i] = el; }}
              draggable={!disabled}
              aria-pressed={held === i}
              aria-label={`${w}, position ${i + 1}`}
              aria-disabled={disabled || undefined}
              onClick={() => press(i)}
              onKeyDown={e => onKeyDown(e, i)}
              onDragStart={() => setHeld(i)}
              onDragOver={e => { e.preventDefault(); setOver(i); }}
              onDragLeave={() => setOver(null)}
              onDrop={e => { e.preventDefault(); move(held, i, false); setOver(null); }}
              onDragEnd={() => { setHeld(null); setOver(null); }}
              className={cn(
                'min-h-11 px-3 py-2 rounded-lg border-2 text-lg select-none transition-colors',
                disabled ? 'cursor-default border-border bg-muted' : 'cursor-grab border-input bg-card hover:border-foreground',
                held === i && 'border-foreground bg-foreground text-background',
                over === i && held !== i && 'border-dashed border-primary bg-accent',
              )}
            >
              {w}
            </button>
          </li>
        ))}
      </ol>
      {!disabled && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" disabled={held === null || held === 0} onClick={() => move(held, held - 1)}>
            <ArrowLeft aria-hidden /> Move left
          </Button>
          <Button type="button" variant="outline" disabled={held === null || held === words.length - 1} onClick={() => move(held, held + 1)}>
            Move right <ArrowRight aria-hidden />
          </Button>
          <span className="text-sm text-muted-foreground">
            {held === null ? 'Select a word to move it, or drag it.' : 'Now choose where it goes.'}
          </span>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{message}</p>
    </div>
  );
}

// Shows an attempt word by word, marking which positions match the answer.
export function OrderComparison({ attempt, answer }) {
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Your order">
      {attempt.map((w, i) => {
        const ok = w === answer[i];
        return (
          <li key={i} className={cn(
            'rounded-md border-2 px-2 py-1 text-center text-base bg-card text-foreground',
            ok ? 'border-emerald-600' : 'border-dashed border-rose-600',
          )}>
            <span lang="th">{w}</span>
            <span className="block text-xs">{ok ? '✓ in place' : '✗ moved'}</span>
          </li>
        );
      })}
    </ol>
  );
}
