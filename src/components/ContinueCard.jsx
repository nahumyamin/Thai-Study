import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { PASSAGES } from '../data/passages.js';
import { allVocab } from '../data/vocab.js';
import { pageName } from '../data/studyHubs.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Button } from '@/components/ui/button';
import { LAST_KEY } from '@/lib/activity.js';
import { loadRound, markResume, setReturn } from '@/lib/rounds.js';
import { readStore } from '@/lib/storage.js';

// What "Continue" would open: the last activity, at the place it was left.
function lastActivity(uid) {
  const last = readStore(LAST_KEY, null);
  if (!last?.page) return null;
  const name = pageName(last.page);
  const round = loadRound(last.page, uid);
  if (round?.questions?.length) {
    return { page: last.page, name, detail: `Question ${round.idx + 1} of ${round.questions.length}`, resume: true };
  }
  if (last.page === 'passages') {
    const opts = Object.fromEntries(new URLSearchParams(last.search));
    const title = PASSAGES[Number(opts.p) - 1]?.title;
    return { page: 'passages', name, detail: title ?? 'Passage list', opts };
  }
  if (last.page === 'cards') {
    const word = allVocab.find(w => w.id === readStore('thai-study-cards-resume', null)?.id);
    return { page: 'cards', name, detail: word ? `Last card: ${word.thai}` : 'Card list' };
  }
  // Pages without rounds simply open again
  const plain = ['mistakes', 'lists', 'pathways'].includes(last.page);
  return { page: last.page, name, detail: plain ? null : 'Starts a new round' };
}

export default function ContinueCard({ showPage, fallback = null }) {
  const uid = useAuth().user?.id ?? null;
  const last = useMemo(() => lastActivity(uid), [uid]);
  if (!last) return fallback;
  const open = () => {
    if (last.resume) { setReturn(last.page, last.name); markResume(); }
    showPage(last.page, last.opts);
  };
  return (
    <div>
      <Button size="lg" className="h-auto min-h-12 py-2.5 text-base whitespace-normal text-left" onClick={open}>
        Continue {last.name} <ArrowRight aria-hidden />
      </Button>
      {last.detail && <p className="text-sm text-muted-foreground mt-2">{last.detail}</p>}
    </div>
  );
}
