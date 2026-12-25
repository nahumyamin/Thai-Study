import { ArrowLeft, X } from 'lucide-react';
import { useStored } from '@/lib/storage.js';
import { clearReturn, markResume } from '@/lib/rounds.js';
import { Button } from '@/components/ui/button';

// "Back to Quiz, question 4": shown after following a lookup link from an exercise.
export default function ReturnBar({ activePage, showPage }) {
  const [target] = useStored('thai-study-return', null);
  if (!target || target.resume || target.page === activePage) return null;
  return (
    <div role="region" data-return-bar aria-label="Return to your exercise" className="border-t-2 border-primary bg-card">
      <div className="max-w-[1200px] mx-auto px-5 py-3 flex items-center gap-2">
        <Button className="min-h-11 min-w-0 shrink" onClick={() => { markResume(); showPage(target.page); }}>
          <ArrowLeft aria-hidden /><span className="truncate">Back to {target.label}</span>
        </Button>
        <Button variant="ghost" className="min-h-11" onClick={clearReturn}><X aria-hidden />Dismiss</Button>
      </div>
    </div>
  );
}
