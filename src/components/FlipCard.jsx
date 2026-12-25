import { useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Two-sided card. The flip control is a real button laid over the card, and
 * extra actions (star, audio) sit beside it rather than inside it, so each one
 * works by keyboard without flipping the card.
 *
 * Uncontrolled by default; pass `flipped` + `onFlip` to control it.
 */
export default function FlipCard({
  front, back, frontLabel, backLabel, actions, strip, minHeight, flipped: controlled, onFlip, eager = false, className, buttonRef,
}) {
  const [own, setOwn] = useState(false);
  const [activated, setActivated] = useState(eager);
  const flipped = controlled ?? own;

  const flip = () => {
    const apply = () => (onFlip ? onFlip() : setOwn(f => !f));
    if (activated) { apply(); return; }
    // Apply the 3D context first, then flip on the next frame so it animates
    setActivated(true);
    requestAnimationFrame(() => requestAnimationFrame(apply));
  };

  return (
    <div className={cn('card-wrapper relative', activated && 'activated', flipped && 'flipped', className)} style={minHeight ? { minHeight } : undefined}>
      <div className="card-inner" aria-hidden>
        <div className="card-face flex flex-col items-center justify-center border border-border bg-card rounded-lg px-4 pt-12 pb-10 select-none">
          {strip && <div className="absolute top-0 inset-x-0 h-1 rounded-t-lg" style={{ background: strip }} />}
          {front}
          <div className="absolute bottom-3 text-xs text-muted-foreground">Flip</div>
        </div>
        <div className="card-face card-back card-back-rich flex flex-col items-center justify-center rounded-lg px-4 pt-12 pb-10 select-none">
          {strip && <div className="absolute top-0 inset-x-0 h-1 rounded-t-lg" style={{ background: strip }} />}
          {back}
        </div>
      </div>
      <button
        ref={buttonRef}
        type="button"
        onClick={flip}
        aria-label={flipped ? `${backLabel}. Flip back` : `${frontLabel}. Flip to see the answer`}
        className="absolute inset-0 z-[1] rounded-lg cursor-pointer bg-transparent hover:ring-2 hover:ring-primary"
      />
      <span className="sr-only" role="status">{flipped ? backLabel : ''}</span>
      {actions && <div className="absolute top-2 inset-x-2 z-[2] flex justify-between pointer-events-none [&>*]:pointer-events-auto">{actions(flipped)}</div>}
    </div>
  );
}
