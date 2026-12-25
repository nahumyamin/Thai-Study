import { Check } from 'lucide-react';
import { useState } from 'react';
import { REGISTER_CATEGORIES, REGISTER_INTRO, REGISTER_LABELS } from '../data/registers.js';
import { Separator } from '@/components/ui/separator';
import { useRomaji } from '../context/RomajiContext.jsx';
import SpeakButton from '@/components/SpeakButton.jsx';
import { cn } from '@/lib/utils';

// One register cell
function RegisterCell({ data, regKey }) {
  const cfg = REGISTER_LABELS[regKey];
  const { showRomaji } = useRomaji();
  return (
    <div className={cn('rounded-lg border p-3 flex flex-col gap-1.5', cfg.bg, cfg.border)}>
      <div className="flex items-start justify-between gap-1">
        <span className="text-base font-thai-display leading-snug text-foreground">{data.thai}</span>
        <SpeakButton text={data.thai} size="sm" />
      </div>
      {showRomaji && <div className="text-xs italic text-muted-foreground">{data.rom}</div>}
      {data.note && (
        <div className="text-xs text-muted-foreground leading-snug border-t border-current/10 pt-1 mt-0.5">
          {data.note}
        </div>
      )}
    </div>
  );
}

// One situation card
function SituationCard({ item }) {
  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/60 bg-muted/20 flex items-baseline justify-between gap-2">
        <span className="font-semibold text-sm text-foreground">{item.concept}</span>
        <span className="text-xs text-muted-foreground italic shrink-0">{item.context}</span>
      </div>

      {/* 4 register cells — 2-col grid on mobile, 4-col on desktop */}
      <div className="p-3 grid grid-cols-2 lg:grid-cols-4 gap-2">
        {Object.keys(REGISTER_LABELS).map(key => (
          <div key={key} className="flex flex-col gap-1">
            <div className={cn('text-xs font-bold  ', REGISTER_LABELS[key].color)}>
              {REGISTER_LABELS[key].en}
              <span className="ml-1 font-normal normal-case tracking-normal">
                {REGISTER_LABELS[key].th}
              </span>
            </div>
            <RegisterCell data={item[key]} regKey={key} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const [activeCategory, setActiveCategory] = useState('all');

  const visibleCategories = activeCategory === 'all'
    ? REGISTER_CATEGORIES
    : REGISTER_CATEGORIES.filter(c => c.id === activeCategory);

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Thai <em className="text-primary-ink not-italic font-medium">Registers</em>
      </h1>
      <Separator className="mb-4" />
      <p className="text-sm text-muted-foreground leading-relaxed mb-6 max-w-2xl">{REGISTER_INTRO}</p>

      {/* Register legend */}
      <div className="flex flex-wrap gap-2 mb-6">
        {Object.entries(REGISTER_LABELS).map(([key, cfg]) => (
          <div key={key} className={cn('flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border', cfg.bg, cfg.border, cfg.color)}>
            <span className="font-semibold">{cfg.en}</span>
            <span>{cfg.th}</span>
          </div>
        ))}
      </div>

      {/* Category filter */}
      <div className="flex flex-wrap gap-2 mb-8">
        <button
          onClick={() => setActiveCategory('all')}
          aria-pressed={activeCategory === 'all'}
          className="chip"
        >
          {activeCategory === 'all' && <Check className="size-3.5" aria-hidden />}All
        </button>
        {REGISTER_CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            aria-pressed={activeCategory === cat.id}
            className="chip"
          >
            {activeCategory === cat.id && <Check className="size-3.5" aria-hidden />}{cat.label}
          </button>
        ))}
      </div>

      {/* Situation cards */}
      <div className="flex flex-col gap-8">
        {visibleCategories.map(cat => (
          <section key={cat.id}>
            {activeCategory === 'all' && (
              <h2 className="text-xs font-semibold text-muted-foreground mb-3">
                {cat.label}
              </h2>
            )}
            <div className="flex flex-col gap-4">
              {cat.items.map(item => (
                <SituationCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Footer note */}
      <div className="mt-10 pt-6 border-t border-border text-xs text-muted-foreground leading-relaxed max-w-2xl">
        <strong className="text-foreground">Note on ครับ / ค่ะ:</strong> Male speakers use <strong>ครับ</strong>; female speakers use <strong>ค่ะ</strong> (statements) or <strong>คะ</strong> (questions). These politeness particles are shown as <em>ครับ / ค่ะ</em> throughout this page — always pick the one that matches your gender.
      </div>
    </div>
  );
}
