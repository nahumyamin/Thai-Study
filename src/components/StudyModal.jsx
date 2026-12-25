import { useState, useEffect, useCallback, useRef } from 'react';
import { Check, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { topics } from '../data/vocab.js';
import { topicEn } from '../data/topicLabels.js';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import FlipCard from './FlipCard.jsx';
import SpeakButton from './SpeakButton.jsx';
import StarButton from './StarButton.jsx';
import AddToList from './AddToList.jsx';
import { cn } from '@/lib/utils';
import { queueAnswer, queueSession } from '@/lib/saves.js';
import { useAuth } from '../context/AuthContext.jsx';
import SaveNotices from './SaveNotices.jsx';

const THAI_FONT_CLASS = { kanit: 'font-thai-kanit', 'noto-sans': 'font-thai-noto-sans', sriracha: 'font-thai-sriracha', athiti: 'font-thai-athiti' };

export default function StudyModal({ words, initialIndex, starred, onToggleStar, onClose, onProgress, showRomaji = true, thaiFont = 'default' }) {
  const { user } = useAuth();
  const uid = user?.id;
  const [idx, setIdx] = useState(initialIndex || 0);
  const [flipped, setFlipped] = useState(false);
  const [tally, setTally] = useState({ known: 0, learning: 0 });
  const startedAt = useRef(null);
  const seen = useRef(new Set());
  const cardRef = useRef(null);
  const current = words[idx];

  useEffect(() => { startedAt.current = Date.now(); }, []);
  useEffect(() => { onProgress?.(idx); }, [idx, onProgress]);

  const handleClose = useCallback(() => {
    if (seen.current.size > 0) {
      const secs = Math.round((Date.now() - startedAt.current) / 1000);
      queueSession(uid, 'flashcard', seen.current.size, Math.min(tally.known, seen.current.size), secs);
    }
    onClose();
  }, [uid, onClose, tally.known]);

  const go = useCallback((step) => {
    setIdx(i => (i + step + words.length) % words.length);
    setFlipped(false);
    cardRef.current?.focus();
  }, [words.length]);

  const grade = useCallback((known) => {
    if (!current) return;
    queueAnswer(uid, current, known);
    seen.current.add(current.thai);
    setTally(t => known ? { ...t, known: t.known + 1 } : { ...t, learning: t.learning + 1 });
    go(1);
  }, [uid, current, go]);

  useEffect(() => {
    const handler = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === '1' && flipped) grade(true);
      else if (e.key === '2' && flipped) grade(false);
      // Enter and Space belong to whichever button has focus
      else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button')) { e.preventDefault(); setFlipped(f => !f); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [go, grade, flipped]);

  if (!current) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) handleClose(); }}>
      <DialogContent
        className="max-w-lg w-full p-0 gap-0 max-h-[95dvh] overflow-y-auto"
        showCloseButton={false}
        onOpenAutoFocus={e => { e.preventDefault(); cardRef.current?.focus(); }}
      >
        <DialogTitle className="sr-only">Study mode</DialogTitle>
        <DialogDescription className="sr-only">
          Flip the card, then mark whether you know it. Arrow keys change card; 1 marks known, 2 marks still learning.
        </DialogDescription>

        <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-border">
          <span className="text-sm text-muted-foreground">
            Card {idx + 1} of {words.length}
            {(tally.known > 0 || tally.learning > 0) && ` · ${tally.known} known, ${tally.learning} still learning`}
          </span>
          <Button variant="ghost" onClick={handleClose}>Finish</Button>
        </div>

        {/* overflow-hidden: the 3D flip briefly overshoots and would flash a scrollbar */}
        <div className="p-3 overflow-hidden">
          <FlipCard
            eager
            buttonRef={cardRef}
            minHeight="18rem"
            flipped={flipped}
            onFlip={() => setFlipped(f => !f)}
            strip={topics[current.topic]?.color || '#888'}
            frontLabel={current.thai}
            backLabel={`${current.thai}: ${current.en}`}
            front={<div lang="th" className={cn('text-5xl sm:text-6xl text-foreground text-center', THAI_FONT_CLASS[thaiFont] ?? 'font-thai-display')}>{current.thai}</div>}
            back={
              <>
                <div className="text-2xl font-serif text-center leading-snug">{current.en}</div>
                {showRomaji && <div className="text-base italic text-center text-zinc-200 mt-1">{current.rom}</div>}
                {current.ex && <div lang="th" className="text-base text-center text-zinc-200 mt-2">{current.ex}</div>}
                <div className="absolute bottom-3 text-xs text-zinc-300">{topicEn(current.topic)}</div>
              </>
            }
            actions={(f) => (
              <>
                <StarButton starred={starred.has(current.thai)} word={current.thai} onDark={f} onToggle={() => onToggleStar(current.thai)} />
                <span className="flex">
                  <AddToList word={current.thai} onDark={f} />
                  <SpeakButton key={current.thai} text={current.thai} onDark={f} className="border-transparent bg-transparent" />
                </span>
              </>
            )}
          />
        </div>

        <div className="flex items-center justify-between px-3 pb-3 gap-2">
          {flipped ? (
            <>
              <Button variant="outline" className="flex-1 min-h-12" onClick={() => grade(false)}><RotateCcw aria-hidden /> Still learning</Button>
              <Button className="flex-1 min-h-12" onClick={() => grade(true)}><Check aria-hidden /> Know it</Button>
            </>
          ) : (
            <>
              <Button variant="outline" className="min-h-12" onClick={() => go(-1)}><ChevronLeft aria-hidden /> Previous</Button>
              <Button variant="outline" className="min-h-12" onClick={() => go(1)}>Next <ChevronRight aria-hidden /></Button>
            </>
          )}
        </div>
        {/* The page behind the dialog can't be reached, so say it here too */}
        <SaveNotices />
      </DialogContent>
    </Dialog>
  );
}
