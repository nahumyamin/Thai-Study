import { cn } from '@/lib/utils';

/**
 * Small, unobtrusive control shown during active practice that steps the user
 * back to the tool's instructions / setup screen. Used across all practice tools
 * for a consistent exit affordance.
 */
export default function ExitButton({ onClick, className = '', label = 'Exit' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1 min-h-10 px-2 text-sm font-medium text-muted-foreground',
        'hover:text-foreground transition-colors cursor-pointer',
        className,
      )}
      aria-label={`${label} to the start screen`}
    >
      <span aria-hidden className="text-sm leading-none">←</span> {label}
    </button>
  );
}
