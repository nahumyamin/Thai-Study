import { useState, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import ClassBadge from '@/components/ClassBadge.jsx';
import { finalInfo } from '../data/consonants.js';
import FlipCard from './FlipCard.jsx';
import { Check } from 'lucide-react';

const CLASS_LABEL = { low: 'Low', mid: 'Mid', high: 'High' };
const CLASS_STRIP = { low: '#16a34a', mid: '#2563eb', high: '#b91c1c' };

export default function ConsonantStudyModal({ cards, onClose }) {
  const [deck, setDeck] = useState(cards);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [known, setKnown] = useState(() => new Set());
  const [learning, setLearning] = useState(() => new Set());

  const current = deck[idx];

  const flip = useCallback(() => setFlipped(f => !f), []);
  const goPrev = useCallback(() => { setIdx(i => Math.max(0, i - 1)); setFlipped(false); }, []);
  const goNext = useCallback(() => { setIdx(i => Math.min(deck.length - 1, i + 1)); setFlipped(false); }, [deck.length]);

  const grade = useCallback((isKnown) => {
    if (!current) return;
    const L = current.l;
    setKnown(prev => { const n = new Set(prev); if (isKnown) n.add(L); else n.delete(L); return n; });
    setLearning(prev => { const n = new Set(prev); if (isKnown) n.delete(L); else n.add(L); return n; });
    if (idx + 1 < deck.length) { setIdx(idx + 1); setFlipped(false); }
    else { setDone(true); }
  }, [current, idx, deck.length]);

  const restart = useCallback((nextDeck) => {
    setDeck(nextDeck);
    setIdx(0);
    setFlipped(false);
    setDone(false);
    setKnown(new Set());
    setLearning(new Set());
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (done) return;
      if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'ArrowRight') goNext();
      else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button')) { e.preventDefault(); flip(); }
      else if (e.key === '1' && flipped) grade(true);
      else if (e.key === '2' && flipped) grade(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goPrev, goNext, flip, grade, onClose, flipped, done]);

  if (!current && !done) return null;

  // ── Session summary ───────────────────────────────────────────────
  if (done) {
    const learnCards = cards.filter(c => learning.has(c.l));
    return (
      <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent showCloseButton={false} aria-describedby={undefined} className="max-w-lg w-full p-0 gap-0 border border-border bg-background max-h-[95dvh] overflow-y-auto">
          <DialogTitle className="sr-only">Study session complete</DialogTitle>
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-xs text-muted-foreground tracking-wide">Session complete</span>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-lg leading-none px-1 bg-transparent border-none cursor-pointer transition-colors" aria-label="Close">✕</button>
          </div>

          <div className="px-6 py-8 text-center">
            <div className="font-serif text-6xl italic text-primary-ink leading-none mb-1">{known.size}/{deck.length}</div>
            <div className="text-sm text-muted-foreground mb-6">marked “Know it”</div>

            {learnCards.length > 0 ? (
              <div className="text-left mb-6">
                <div className="text-xs font-semibold text-muted-foreground mb-2 pb-2 border-b border-border">
                  Still learning ({learnCards.length})
                </div>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] gap-1.5">
                  {learnCards.map((c, i) => (
                    <div key={i} className="text-center py-2 rounded border border-border">
                      <div className="font-thai-display text-2xl text-foreground leading-none">{c.l}</div>
                      <div className="text-xs capitalize text-muted-foreground mt-0.5">{c.cls}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground mb-6">You knew every card.</p>
            )}

            <div className="flex flex-col gap-2">
              {learnCards.length > 0 && (
                <Button onClick={() => restart(learnCards)}>Review still learning ({learnCards.length})</Button>
              )}
              <Button variant="outline" onClick={() => restart(cards)}>Study all again</Button>
              <Button variant="ghost" onClick={onClose}>Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // ── Card view ─────────────────────────────────────────────────────
  const fin = finalInfo(current.l);
  const strip = CLASS_STRIP[current.cls];
  const finText = fin ? `as a final ${fin.final}, ${fin.syllable} syllable` : 'not used as a final';

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="max-w-lg w-full p-0 gap-0 border border-border bg-background max-h-[95dvh] overflow-y-auto">
        <DialogTitle className="sr-only">Consonant Study Mode</DialogTitle>

        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <span className="text-xs text-muted-foreground tracking-wide">{idx + 1} / {deck.length}</span>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-lg leading-none px-1 bg-transparent border-none cursor-pointer transition-colors" aria-label="Close">✕</button>
        </div>

        {/* Card area */}
        <div className="p-3 overflow-hidden">
          <FlipCard
            eager
            minHeight="18rem"
            flipped={flipped}
            onFlip={flip}
            strip={strip}
            frontLabel={`${current.l}, ${CLASS_LABEL[current.cls]} class`}
            backLabel={`${current.name}, ${CLASS_LABEL[current.cls]} class, sound ${current.sound}, ${finText}`}
            front={<div lang="th" className="font-thai-display text-[5rem] text-foreground leading-tight">{current.l}</div>}
            back={
              <>
                <div className="text-sm italic text-zinc-200 mb-1">{current.name}</div>
          <div className="flex items-center gap-2 mb-2">
            <ClassBadge cls={current.cls} label={CLASS_LABEL[current.cls]} />
            <span className="text-lg font-semibold">/{current.sound}/</span>
          </div>
          <div className="text-center text-sm leading-snug">
            {fin ? (
              <>As a final: <span className="font-semibold">/{fin.final}/</span>, {fin.syllable === 'dead' ? '■ dead' : '○ live'} syllable</>
            ) : 'Not used as a final'}
          </div>
              </>
            }
            actions={(f) => (f ? <span /> : <ClassBadge cls={current.cls} className="self-start" />)}
          />
        </div>

        {/* Nav bar */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-border shrink-0 gap-2">
          {flipped ? (
            <>
              <Button variant="outline" className="flex-1 min-h-12" onClick={() => grade(false)}>Still learning</Button>
              <Button className="flex-1 min-h-12" onClick={() => grade(true)}><Check aria-hidden /> Know it</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="icon" className="min-h-12 w-12 text-2xl " onClick={goPrev} disabled={idx === 0} aria-label="Previous">‹</Button>
              <span className="text-xs text-muted-foreground tracking-wide">Flip the card to mark it</span>
              <Button variant="outline" size="icon" className="min-h-12 w-12 text-2xl " onClick={goNext} disabled={idx === deck.length - 1} aria-label="Next">›</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
