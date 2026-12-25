import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { speakThai } from '@/lib/speech.js';
import { cn } from '@/lib/utils';

// One audio button for the whole app: idle, playing and failed states.
export default function SpeakButton({ text, label, size = 'md', className, onDark = false, tabIndex }) {
  const [state, setState] = useState('idle'); // idle | playing | error
  const play = (e) => {
    e.stopPropagation();
    speakThai(text, {
      onStart: () => setState('playing'),
      onEnd: () => setState(s => (s === 'error' ? s : 'idle')),
      onError: () => setState('error'),
    });
  };
  const Icon = state === 'error' ? VolumeX : Volume2;
  const name = state === 'error'
    ? 'Audio is unavailable in this browser. Try again'
    : label ?? `Listen to ${text}`;
  return (
    <button
      type="button"
      onClick={play}
      aria-label={name}
      title={name}
      tabIndex={tabIndex}
      data-state={state}
      className={cn(
        'inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer shrink-0',
        size === 'lg' ? 'size-16 [&_svg]:size-7' : size === 'sm' ? 'size-8 [&_svg]:size-4' : 'size-10 [&_svg]:size-[1.15rem]',
        onDark
          ? 'border-white/25 text-zinc-100 hover:bg-white/10'
          : 'border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary',
        state === 'playing' && (onDark ? 'bg-white/15 border-white/60' : 'bg-primary/15 border-primary text-foreground'),
        state === 'error' && 'border-dashed',
        className,
      )}
    >
      <Icon aria-hidden />
    </button>
  );
}
