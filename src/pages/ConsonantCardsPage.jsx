import { useState, useMemo } from 'react';
import { CONSONANTS, finalInfo } from '../data/consonants.js';
import { track } from '@/lib/analytics.js';
import ClassBadge from '@/components/ClassBadge.jsx';
import ConsonantStudyModal from '@/components/ConsonantStudyModal.jsx';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import FlipCard from '@/components/FlipCard.jsx';
import SpeakButton from '@/components/SpeakButton.jsx';

const CLASS_LABEL = { low: 'Low', mid: 'Mid', high: 'High' };

const CLASS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'low', label: 'Low' },
  { key: 'mid', label: 'Mid' },
  { key: 'high', label: 'High' },
];

const finalText = (fin) => fin ? `as a final /${fin.final}/, ${fin.syllable} syllable` : 'not used as a final';

function ConsonantCard({ c }) {
  const fin = finalInfo(c.l);
  return (
    <FlipCard
      frontLabel={`${c.l}, ${CLASS_LABEL[c.cls]} class`}
      backLabel={`${c.name}, ${CLASS_LABEL[c.cls]} class, sound ${c.sound}, ${finalText(fin)}`}
      front={<div lang="th" className="font-thai-display text-[3.5rem] text-foreground leading-tight">{c.l}</div>}
      back={
        <>
          <div className="text-sm italic text-zinc-200 mb-1">{c.name}</div>
          <div className="flex items-center gap-2 mb-2">
            <ClassBadge cls={c.cls} label={CLASS_LABEL[c.cls]} />
            <span className="text-lg font-semibold">/{c.sound}/</span>
          </div>
          <div className="text-center text-sm leading-snug">
            {fin ? (
              <>As a final: <span className="font-semibold">/{fin.final}/</span>, {fin.syllable === 'dead' ? '■ dead' : '○ live'} syllable</>
            ) : 'Not used as a final'}
          </div>
        </>
      }
      actions={(flipped) => (
        <>
          {flipped ? <span /> : <ClassBadge cls={c.cls} className="self-start" />}
          <SpeakButton text={c.name || c.l} label={`Listen to ${c.l}`} onDark={flipped} className="border-transparent bg-transparent" />
        </>
      )}
    />
  );
}

export default function ConsonantCardsPage() {
  const [activeClass, setActiveClass] = useState('all');
  const [studyOpen, setStudyOpen] = useState(false);

  const counts = useMemo(() => {
    const c = { all: CONSONANTS.length, low: 0, mid: 0, high: 0 };
    for (const k of CONSONANTS) c[k.cls] = (c[k.cls] ?? 0) + 1;
    return c;
  }, []);

  const filtered = useMemo(
    () => (activeClass === 'all' ? CONSONANTS : CONSONANTS.filter(c => c.cls === activeClass)),
    [activeClass]
  );

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Consonant <em className="text-primary-ink not-italic font-medium">Cards</em>
      </h1>
      <Separator className="mb-6" />

      <p className="text-sm text-muted-foreground leading-relaxed max-w-[560px] mb-3">
        Flip each consonant to see its <strong>class</strong>, the <strong>sound</strong> it makes, and the
        kind of syllable it forms as a final. Stop finals (/k/, /p/, /t/) make a{' '}
        <strong>■ dead</strong> syllable;
        sonorant finals (/ng/, /n/, /m/, /y/, /w/) make a{' '}
        <strong>○ live</strong> one.
      </p>
      <p className="text-xs text-muted-foreground mb-6">
        Six consonants — ฉ ผ ฝ ห อ ฮ — are never used as a final.
      </p>

      {/* Study mode launcher */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Button
          onClick={() => { setStudyOpen(true); track('study_mode_start', { game: 'consonant_cards', count: filtered.length }); }}
          className="w-full sm:w-auto"
        >
          ▶ Study Mode
        </Button>
        <span className="text-xs text-muted-foreground">
          Flip through {filtered.length} card{filtered.length === 1 ? '' : 's'} and mark what you know.
        </span>
      </div>

      {/* Class filter */}
      <div className="flex flex-wrap gap-1.5 mb-6">
        {CLASS_FILTERS.map(({ key, label }) => (
          <Button
            key={key}
            size="sm"
            aria-pressed={activeClass === key}
            variant={activeClass === key ? 'default' : 'outline'}
            onClick={() => { setActiveClass(key); if (key !== 'all') track('filter_class', { game: 'consonant_cards', cls: key }); }}
          >
            {label}
            <span className="ml-1.5 text-xs tabular-nums">{counts[key] ?? 0}</span>
          </Button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground text-center mb-4">Tap any card to flip it</p>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3">
        {filtered.map((c, i) => (
          <ConsonantCard key={c.l + i} c={c} />
        ))}
      </div>

      {studyOpen && (
        <ConsonantStudyModal cards={filtered} onClose={() => setStudyOpen(false)} />
      )}
    </div>
  );
}
