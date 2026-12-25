import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import SpeakButton from '@/components/SpeakButton.jsx';
import { useOpenItem } from '@/lib/useOpenItem.js';
import { FOOD, FOOD_INTRO, REGIONS } from '../data/food.js';
import { Separator } from '@/components/ui/separator';
import { useRomaji } from '../context/RomajiContext.jsx';
import { cn } from '@/lib/utils';

// ── Vocab row ─────────────────────────────────────────────────────
function VocabRow({ v }) {
  const { showRomaji } = useRomaji();
  return (
    <div className="py-2 border-b border-border/50 last:border-0">
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="font-thai-display text-lg text-foreground leading-snug">{v.thai}</span>
        {showRomaji && <span className="text-xs italic text-muted-foreground">{v.rom}</span>}
      </div>
      <span className="text-sm text-muted-foreground">{v.en}</span>
    </div>
  );
}

// ── Food card ─────────────────────────────────────────────────────
function FoodCard({ dish, isActive, onToggle }) {
  const region = REGIONS[dish.region];
  const { showRomaji } = useRomaji();

  return (
    <div
      id={`food-${dish.id}`}
      tabIndex={-1}
      className={cn(
        'scroll-mt-32 rounded-lg border bg-card overflow-hidden transition-shadow',
        isActive ? 'border-primary shadow-md ring-1 ring-primary/30' : 'border-border hover:shadow-sm'
      )}
    >
      {/* Header — always visible, click to expand */}
      <div className="relative flex items-center gap-4 p-5 hover:bg-accent">
        {/* Emoji */}
        <div className="text-4xl leading-none w-12 text-center shrink-0">{dish.emoji}</div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-serif text-xl font-normal leading-snug">
              {/* The button covers the whole header; the speaker sits above it */}
              <button type="button" aria-expanded={isActive} onClick={onToggle} className="text-left cursor-pointer after:absolute after:inset-0">{dish.name}</button>
            </h2>
            <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full border', region.bg, region.text)}>
              {region.label}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="font-thai-display text-lg text-primary-ink leading-snug">{dish.thai}</span>
            <SpeakButton text={dish.thai} size="sm" className="relative z-10" />
          </div>
          {showRomaji && <div className="text-xs italic text-muted-foreground mt-0.5">{dish.rom}</div>}
        </div>

        {/* Chevron */}
        <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', isActive && 'rotate-180')} aria-hidden />
      </div>

      {/* Expandable body */}
      {isActive && (
        <div className="px-5 pb-6 border-t border-border/50">
          {/* Flavor strip */}
          <div
            className="text-sm font-semibold mt-4 mb-4 px-3 py-1.5 rounded-full inline-block"
            style={{ backgroundColor: region.color + '20' }}
          >
            {dish.flavor}
          </div>

          {/* Description */}
          <p className="text-sm text-muted-foreground leading-relaxed mb-6 max-w-[72ch]">
            {dish.description}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Ingredients */}
            <div>
              <h3 className="text-xs font-bold text-muted-foreground mb-2">
                Key Ingredients
              </h3>
              <ul className="flex flex-col">
                {dish.ingredients.map((ing) => (
                  <li key={ing.thai} className="flex items-start gap-2 py-1.5 border-b border-border/40 last:border-0">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0 mt-2"
                      style={{ backgroundColor: region.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="font-thai-display text-base text-foreground leading-snug">{ing.thai}</span>
                        {showRomaji && <span className="text-xs italic text-muted-foreground">{ing.rom}</span>}
                      </div>
                      <span className="text-sm text-muted-foreground">{ing.en}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Vocab */}
            <div>
              <h3 className="text-xs font-bold text-muted-foreground mb-2">
                Words to Know
              </h3>
              <div>
                {dish.vocab.map(v => <VocabRow key={v.thai} v={v} />)}
              </div>
            </div>
          </div>

          {/* How to order */}
          <div className="mb-5">
            <h3 className="text-xs font-bold text-muted-foreground mb-3">
              How to Order
            </h3>
            <div className="flex flex-col gap-2">
              {dish.ordering.map(o => (
                <div
                  key={o.thai}
                  className="flex items-start gap-3 p-3 rounded-lg bg-muted/40 border border-border/60"
                >
                  <SpeakButton text={o.thai} size="sm" />
                  <div className="min-w-0">
                    <span className="font-thai-display text-base text-foreground block leading-snug">{o.thai}</span>
                    {showRomaji && <span className="text-xs italic text-muted-foreground block">{o.rom}</span>}
                    <span className="text-sm text-muted-foreground block mt-0.5">{o.en}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tip */}
          <div className="flex gap-3 p-4 rounded-lg border-l-4 bg-muted/30" style={{ borderLeftColor: region.color }}>
            <span className="text-xl shrink-0 mt-0.5">💡</span>
            <p className="text-sm text-muted-foreground leading-relaxed">{dish.tip}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────
export default function FoodPage() {
  const linked = useOpenItem('food');
  const [picked, setPicked] = useState(undefined); // undefined = follow the link
  const activeId = picked === undefined ? linked : picked;
  const [regionFilter, setRegionFilter] = useState(null);

  const toggle = (id) => {
    setPicked(activeId === id ? null : id);
  };

  const visible = regionFilter
    ? FOOD.filter(d => d.region === regionFilter)
    : FOOD;

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Thai <em className="text-primary-ink not-italic font-medium">Food</em>
      </h1>
      <p className="text-xs font-bold text-muted-foreground mb-1">อาหารไทย</p>
      <Separator className="mb-5" />
      <p className="text-sm text-muted-foreground leading-relaxed mb-8 max-w-[72ch]">
        {FOOD_INTRO}
      </p>

      {/* Region filter pills */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setRegionFilter(null)}
          aria-pressed={!regionFilter}
          className="chip"
        >
          {!regionFilter && <Check className="size-3.5" aria-hidden />}All ({FOOD.length})
        </button>
        {Object.entries(REGIONS).map(([key, meta]) => {
          const count = FOOD.filter(d => d.region === key).length;
          if (!count) return null;
          const active = regionFilter === key;
          return (
            <button
              key={key}
              onClick={() => setRegionFilter(active ? null : key)}
              aria-pressed={active}
              className="chip"
            >
              {active ? <Check className="size-3.5" aria-hidden /> : <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />}
              {meta.label}
              ({count})
            </button>
          );
        })}
      </div>

      {/* Food cards */}
      <div className="flex flex-col gap-3">
        {visible.map(dish => (
          <FoodCard
            key={dish.id}
            dish={dish}
            isActive={activeId === dish.id}
            onToggle={() => toggle(dish.id)}
          />
        ))}
      </div>
    </div>
  );
}
