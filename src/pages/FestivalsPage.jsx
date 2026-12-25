import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import SpeakButton from '@/components/SpeakButton.jsx';
import { useOpenItem } from '@/lib/useOpenItem.js';
import { FESTIVALS, FESTIVALS_INTRO, TYPE_META, MONTHS } from '../data/festivals.js';
import { Separator } from '@/components/ui/separator';
import { useRomaji } from '../context/RomajiContext.jsx';
import { cn } from '@/lib/utils';

// ── Year at a glance ──────────────────────────────────────────────
function YearTimeline({ onSelect }) {
  return (
    <ol className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-3 mb-10" aria-label="The year at a glance">
      {MONTHS.map((m, i) => {
        const inMonth = FESTIVALS.filter(f => f.month === i + 1);
        if (!inMonth.length) return null;
        return (
          <li key={m} className="border-t-2 border-primary pt-1">
            <span className="text-sm font-semibold">{m}</span>
            <ul>
              {inMonth.map(f => (
                <li key={f.id}>
                  <button type="button" onClick={() => onSelect(f.id)} className="text-left text-sm py-1.5 underline underline-offset-4 decoration-muted-foreground hover:decoration-2 cursor-pointer">
                    {f.name}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

// ── Vocabulary row ────────────────────────────────────────────────
function VocabRow({ v }) {
  const { showRomaji } = useRomaji();
  return (
    <div className="py-2 border-b border-border/50 last:border-0">
      <div className="flex items-baseline gap-2 flex-wrap">
        <SpeakButton text={v.thai} size="sm" className="self-center" />
        <span lang="th" className="font-thai-display text-lg text-foreground">{v.thai}</span>
        {showRomaji && <span className="text-xs italic text-muted-foreground">{v.rom}</span>}
      </div>
      <span className="text-sm text-muted-foreground">{v.en}</span>
    </div>
  );
}

// ── Festival card ─────────────────────────────────────────────────
function FestivalCard({ festival, isHighlighted }) {
  // Opens by itself when it is the one that was asked for
  const [toggled, setToggled] = useState(null);
  const open = toggled ?? isHighlighted;
  const setOpen = (fn) => setToggled(fn(open));
  const meta = TYPE_META[festival.type];

  return (
    <div
      id={`festival-${festival.id}`}
      tabIndex={-1}
      className={cn(
        'scroll-mt-32 rounded-lg border bg-card overflow-hidden transition-shadow',
        isHighlighted ? 'border-primary shadow-md ring-1 ring-primary/30' : 'border-border hover:shadow-sm'
      )}
    >
      {/* Header */}
      <button
        type="button"
        aria-expanded={open}
        className="w-full text-left flex items-center gap-4 p-5 cursor-pointer hover:bg-accent -outline-offset-4"
        onClick={() => setOpen(o => !o)}
      >
        {/* Emoji + month dot */}
        <div className="flex flex-col items-center gap-1 shrink-0 w-10">
          <span className="text-3xl leading-none">{festival.emoji}</span>
          <span className="text-xs font-semibold border-b-2" style={{ borderColor: meta.color }}>
            {MONTHS[festival.month - 1]}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-serif text-lg font-normal leading-snug">{festival.name}</h2>
            <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full border', meta.bg, meta.text)}>
              {meta.label}
            </span>
          </div>
          <div className="font-thai-display text-base text-primary-ink mt-0.5">{festival.thaiName}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{festival.dates}</div>
        </div>

        {/* Chevron */}
        <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {/* Expandable body */}
      {open && (
        <div className="px-5 pb-6 border-t border-border/50">
          {/* Description */}
          <p className="text-sm text-muted-foreground leading-relaxed mt-4 mb-5 max-w-[72ch]">
            {festival.description}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Traditions */}
            <div>
              <h3 className="text-xs font-bold text-muted-foreground mb-2">
                Traditions
              </h3>
              <ul className="flex flex-col gap-1.5">
                {festival.traditions.map((t, i) => (
                  <li key={i} className="flex gap-2 text-sm text-foreground leading-snug">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* Vocabulary */}
            <div>
              <h3 className="text-xs font-bold text-muted-foreground mb-2">
                Key Vocabulary
              </h3>
              <div>
                {festival.vocab.map(v => <VocabRow key={v.thai} v={v} />)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────
export default function FestivalsPage() {
  const linked = useOpenItem('festival');
  const [picked, setHighlighted] = useState(null);
  const highlighted = picked ?? linked;
  const [typeFilter, setTypeFilter] = useState(null);

  const handleSelect = (id) => {
    setTypeFilter(null);
    setHighlighted(id);
    setTimeout(() => {
      const el = document.getElementById(`festival-${id}`);
      el?.scrollIntoView({ block: 'start' });
      el?.querySelector('button')?.focus({ preventScroll: true });
    }, 50);
  };

  const visible = typeFilter
    ? FESTIVALS.filter(f => f.type === typeFilter)
    : FESTIVALS;

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Festivals <em className="text-primary-ink not-italic font-medium">&amp; Calendar</em>
      </h1>
      <p className="text-xs font-bold text-muted-foreground mb-1">เทศกาลและวันสำคัญ</p>
      <Separator className="mb-5" />
      <p className="text-sm text-muted-foreground leading-relaxed mb-8 max-w-[72ch]">
        {FESTIVALS_INTRO}
      </p>

      <YearTimeline onSelect={handleSelect} />

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setTypeFilter(null)}
          aria-pressed={!typeFilter}
          className="chip"
        >
          {!typeFilter && <Check className="size-3.5" aria-hidden />}All ({FESTIVALS.length})
        </button>
        {Object.entries(TYPE_META).map(([key, meta]) => {
          const count = FESTIVALS.filter(f => f.type === key).length;
          const active = typeFilter === key;
          return (
            <button
              key={key}
              onClick={() => setTypeFilter(active ? null : key)}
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

      {/* Festival cards */}
      <div className="flex flex-col gap-3">
        {visible.map(f => (
          <FestivalCard
            key={f.id}
            festival={f}
            isHighlighted={highlighted === f.id}
          />
        ))}
      </div>
    </div>
  );
}
