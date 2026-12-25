import { Check } from 'lucide-react';
import { useState } from 'react';
import { TONE_PAIRS, TONE_META, TONE_ORDER, TONE_PAIRS_INTRO } from '../data/pronunciation.js';
import { useRomaji } from '../context/RomajiContext.jsx';
import SpeakButton from '@/components/SpeakButton.jsx';
import { cn } from '@/lib/utils';

// ── Pitch-contour badge for a single tone ─────────────────────────
function ToneBadge({ tone }) {
  const meta = TONE_META[tone];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full pl-1.5 pr-2.5 py-1 border', meta.chip, meta.ring)}>
      <svg className={cn('w-6 h-3.5', meta.text)} viewBox="0 0 80 40" dangerouslySetInnerHTML={{ __html: meta.svgPath }} />
      <span className="text-xs font-semibold leading-none">{tone}</span>
    </span>
  );
}

export default function TonePairsPanel() {
  const { showRomaji } = useRomaji();
  const [activeFirst, setActiveFirst] = useState('all');

  const groups = activeFirst === 'all'
    ? TONE_PAIRS
    : TONE_PAIRS.filter(g => g.first === activeFirst);

  return (
    <div>
      <p className="text-sm text-muted-foreground leading-relaxed mb-6">{TONE_PAIRS_INTRO}</p>

      {/* Filter by first tone */}
      <div className="text-xs font-semibold text-muted-foreground mb-2">
        Filter by first syllable
      </div>
      <div className="flex flex-wrap gap-1.5 mb-8">
        <button
          onClick={() => setActiveFirst('all')}
          aria-pressed={activeFirst === 'all'}
          className="chip"
        >
          {activeFirst === 'all' && <Check className="size-3.5" aria-hidden />}All
        </button>
        {TONE_ORDER.map(tone => {
          const meta = TONE_META[tone];
          const active = activeFirst === tone;
          return (
            <button
              key={tone}
              onClick={() => setActiveFirst(tone)}
              aria-pressed={active}
              className="chip"
            >
              {active ? <Check className="size-3.5" aria-hidden /> : <span className={cn('w-2 h-2 rounded-full', meta.dot)} />}
              {tone}
            </button>
          );
        })}
      </div>

      {/* Tone-pair groups */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {groups.map(group => (
          <div key={`${group.first}-${group.second}`} className="rounded-lg border border-border bg-card overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/30">
              <ToneBadge tone={group.first} />
              <span className="text-muted-foreground text-sm">+</span>
              <ToneBadge tone={group.second} />
            </div>
            <ul className="divide-y divide-border/50">
              {group.words.map(w => (
                <li key={w.thai} className="flex items-center gap-3 px-4 py-2.5">
                  <SpeakButton text={w.thai} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-thai-display text-lg text-foreground leading-snug">{w.thai}</span>
                      {showRomaji && <span className="text-xs italic text-muted-foreground">{w.rom}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground">{w.en}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
