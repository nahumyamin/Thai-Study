import { cn } from '@/lib/utils';

export const FONT_MIN = 1.0;
export const FONT_MAX = 2.5;
export const FONT_STEP = 0.1;

const round1 = (n) => Math.round(n * 10) / 10;

function ResetIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

// Font-size stepper for the passage text. It sits in the toolbar at every width:
// floating over the page on phones hid words and the "Back to…" bar.
// Buttons at their limit use aria-disabled, because a disabled button drops
// keyboard focus back to the top of the page.
export default function PassageFontControl({ scale, setScale }) {
  const atMin = scale <= FONT_MIN + 0.001;
  const atMax = scale >= FONT_MAX - 0.001;

  const button = (label, off, next, icon) => (
    <button
      type="button"
      onClick={() => { if (!off) setScale(next); }}
      aria-disabled={off || undefined}
      aria-label={label}
      title={label}
      className={cn(
        'flex items-center justify-center size-9 rounded-full text-foreground transition-colors',
        off ? 'opacity-40 cursor-default' : 'hover:bg-muted cursor-pointer',
      )}
    >
      {icon}
    </button>
  );

  return (
    <div role="group" aria-label="Font size" className="sm:ml-auto max-w-full flex flex-wrap items-center gap-1 rounded-3xl border border-border bg-card px-1.5 py-1">
      <span className="px-1.5 text-xs font-semibold text-muted-foreground select-none" aria-hidden>Aa</span>
      {button('Decrease font size', atMin, s => round1(Math.max(FONT_MIN, s - FONT_STEP)), <span className="text-lg leading-none">−</span>)}
      <span role="status" className="min-w-10 text-center text-xs font-medium tabular-nums text-foreground select-none">
        {scale.toFixed(1)}×
      </span>
      {button('Increase font size', atMax, s => round1(Math.min(FONT_MAX, s + FONT_STEP)), <span className="text-lg leading-none">+</span>)}
      <span className="w-px h-5 bg-border mx-0.5" aria-hidden />
      {button('Reset font size', atMin, FONT_MIN, <ResetIcon />)}
    </div>
  );
}
