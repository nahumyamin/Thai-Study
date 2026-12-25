import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// Labelled single-choice chips. The selected chip has a tick as well as a fill.
export default function OptionGroup({ label, options, value, onChange, hint, className }) {
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="text-sm font-semibold text-foreground mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(o => {
          const active = value === o.value;
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={active}
              disabled={o.disabled}
              onClick={() => onChange(o.value)}
              className="chip"
            >
              {active && <Check className="size-3.5" aria-hidden />}
              {o.label}
            </button>
          );
        })}
      </div>
      {hint && <p className="text-xs text-muted-foreground mt-2">{hint}</p>}
    </fieldset>
  );
}
