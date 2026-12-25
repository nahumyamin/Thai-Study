import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { topicEn } from '../data/topicLabels.js';
import { track } from '@/lib/analytics.js';
import { useAuth } from '../context/AuthContext.jsx';
import { finished, queueAnswer, queueSession, useSaves } from '@/lib/saves.js';
import { dueWords, fetchProgress, studiedWords } from '@/lib/vocabProgress.js';
import { useCustomLists } from '@/lib/customLists.js';
import { labelFor, wordsFor } from '@/lib/wordSelection.js';
import { useStored } from '@/lib/storage.js';
import ExitButton from '@/components/ExitButton';
import SpeakButton from '@/components/SpeakButton.jsx';
import OptionGroup from '@/components/OptionGroup.jsx';
import { speakThai } from '@/lib/speech.js';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';

// Rendered with the account's id as its key, so an account change starts it afresh:
// nothing loaded or queued for one account is ever shown to, or saved for, another.
export default function ReviewPage({ starred, showRomaji = true, showPage }) {
  const { user } = useAuth();
  const uid = user?.id;
  const { statusOf } = useSaves(uid);
  const { lists } = useCustomLists();
  const [params, setParams] = useSearchParams();
  const listKey = params.get('list'); // review only a custom list
  const startTime = useRef(null);
  const showRef = useRef(null);
  const gradeRef = useRef(null);

  const [screen, setScreen] = useState('intro'); // intro | review | done
  useScrollTopOnChange(screen);
  const [load, setLoad] = useState({ state: 'loading', due: [], studied: 0 }); // loading | ready | error
  const [attempt, setAttempt] = useState(0);
  const [batch, setBatch] = useStored('thai-study-review-batch', 10); // 10 | 20 | 'all'
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [recalled, setRecalled] = useState(0);
  const [reviewed, setReviewed] = useState(() => new Set()); // words saved since loading
  const [saved, setSaved] = useState(0); // words saved in this batch
  const [pending, setPending] = useState(null); // token of the answer being saved
  const pendingRef = useRef(null);

  useEffect(() => {
    if (!uid) return;
    let live = true;
    fetchProgress(uid, 'id, word_id, thai_word, mastery_level, last_seen_at')
      .then(rows => {
        if (live) setLoad({ state: 'ready', due: dueWords(rows), studied: studiedWords(rows).length });
      }, () => { if (live) setLoad({ state: 'error', due: [], studied: 0 }); });
    return () => { live = false; };
  }, [uid, attempt]);

  // Leaving the page: a save still under way must not move anything on
  useEffect(() => () => { pendingRef.current = null; }, []);

  const due = useMemo(() => {
    const only = listKey ? new Set(wordsFor([listKey], { starred, lists }).map(w => w.thai)) : null;
    return load.due.filter(w => !reviewed.has(w) && (!only || only.has(w.thai)));
  }, [load.due, reviewed, listKey, starred, lists]);

  const current = queue[idx];

  useEffect(() => {
    if (screen === 'review') (revealed ? gradeRef : showRef).current?.focus();
  }, [screen, revealed, idx]);

  const start = () => {
    const words = batch === 'all' ? due : due.slice(0, batch);
    setQueue(words);
    setIdx(0);
    setRevealed(false);
    setRecalled(0);
    setSaved(0);
    setScreen('review');
    startTime.current = Date.now();
    track('review_start', { due: due.length, batch: words.length });
  };

  // Only saved words count towards the round
  const finish = (total, correct) => {
    pendingRef.current = null;
    setPending(null);
    window.speechSynthesis?.cancel();
    if (total > 0) {
      queueSession(uid, 'review', total, correct, Math.round((Date.now() - startTime.current) / 1000));
      track('review_complete', { total, recalled: correct });
    }
    setScreen(total > 0 ? 'done' : 'intro');
  };

  const reveal = () => { setRevealed(true); speakThai(current.thai, {}); };

  // Stays on the word until the answer is saved, or the learner stops trying
  const grade = async (gotIt) => {
    if (pendingRef.current !== null) return;
    const token = queueAnswer(uid, current, gotIt);
    pendingRef.current = token;
    setPending(token);
    const result = await finished(token);
    const ok = result === 'saved';
    // 'uncertain' means the word was just answered elsewhere, so it isn't due either
    if (result !== 'discarded') setReviewed(r => new Set(r).add(current));
    if (pendingRef.current !== token) return; // left the batch meanwhile
    pendingRef.current = null;
    setPending(null);
    const total = saved + (ok ? 1 : 0);
    const correct = recalled + (ok && gotIt ? 1 : 0);
    setSaved(total);
    setRecalled(correct);
    if (idx + 1 >= queue.length) { finish(total, correct); return; }
    setIdx(idx + 1);
    setRevealed(false);
  };
  const saveState = pending === null ? null : statusOf(pending);

  if (screen === 'intro') {
    return (
      <Shell>
        <p className="text-base text-muted-foreground leading-relaxed mb-6">
          Words you’ve studied come back when you’re about to forget them. See the English, recall the Thai,
          then check yourself. Words you recall wait longer before the next review.
        </p>
        {user === undefined && <p role="status">Checking your account…</p>}
        {user === null && (
          <div className="rounded-lg border border-border bg-muted p-5">
            <h2 className="text-lg font-semibold mb-1">Spaced Review needs a free account</h2>
            <p className="text-base mb-4">It has to remember when you last saw each word. Without an account, use Quiz, Fill the Blank and your Mistake Notebook.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="lg" onClick={() => showPage('login')}>Log in</Button>
              <Button size="lg" variant="outline" onClick={() => showPage('signup')}>Create a free account</Button>
              <Button size="lg" variant="ghost" onClick={() => showPage('quiz')}>Take a quiz instead</Button>
            </div>
          </div>
        )}
        {user && load.state === 'loading' && <p role="status" className="text-base">Finding words due for review…</p>}
        {user && load.state === 'error' && (
          <div role="alert" className="text-base">
            <p className="mb-3">Your words couldn’t be loaded. Your schedule is safe.</p>
            <Button size="lg" onClick={() => { setLoad(l => ({ ...l, state: 'loading' })); setAttempt(n => n + 1); }}>Try again</Button>
          </div>
        )}
        {user && load.state === 'ready' && (
          <>
            {listKey && (
              <p className="text-base mb-4">
                Only words from <strong>{labelFor(listKey, lists)}</strong>.{' '}
                <button type="button" className="underline underline-offset-4 cursor-pointer py-1" onClick={() => setParams({})}>Review all words</button>
              </p>
            )}
            {due.length === 0 ? (
              <>
                <h2 className="text-xl font-serif mb-2">{load.studied === 0 ? 'No words studied yet' : 'Nothing is due right now'}</h2>
                <p className="text-base text-muted-foreground mb-5">
                  {listKey ? 'A word joins the schedule the first time you answer it in Quiz, Fill the Blank or Flashcards.'
                    : load.studied === 0 ? 'Words join the schedule the first time you answer them in Quiz, Fill the Blank or Flashcards.'
                    : `You’re up to date with all ${load.studied.toLocaleString('en-US')} words you’ve studied.`}
                </p>
                <Button size="lg" onClick={() => showPage('quiz')}>Take a quiz</Button>
              </>
            ) : (
              <>
                <p className="mb-5"><span className="font-serif text-4xl text-primary-ink">{due.length.toLocaleString('en-US')}</span> <span className="text-base">word{due.length === 1 ? '' : 's'} due</span></p>
                <OptionGroup className="mb-6" label="How many now?" value={batch} onChange={setBatch}
                  options={[{ value: 10, label: '10' }, { value: 20, label: '20' }, { value: 'all', label: `All ${due.length.toLocaleString('en-US')}` }]}
                  hint="The most overdue words come first. The rest stay due until you get to them." />
                <Button size="lg" className="min-h-12 text-base" onClick={start}>Review {batch === 'all' ? due.length : Math.min(batch, due.length)} word{(batch === 'all' ? due.length : Math.min(batch, due.length)) === 1 ? '' : 's'}</Button>
              </>
            )}
          </>
        )}
      </Shell>
    );
  }

  if (screen === 'done') {
    const more = batch === 'all' ? due.length : Math.min(batch, due.length);
    return (
      <Shell>
        <p className="font-serif text-6xl text-primary-ink my-4 leading-none">{recalled}/{saved}</p>
        <p className="text-lg mb-2">recalled from memory.</p>
        <p className="text-base text-muted-foreground mb-6">
          {due.length === 0 ? 'Nothing else is due.' : `${due.length.toLocaleString('en-US')} word${due.length === 1 ? '' : 's'} still due. They’ll wait.`}
        </p>
        <div className="flex gap-2 flex-wrap">
          {more > 0 && <Button size="lg" onClick={start}>Review {more} more</Button>}
          <Button size="lg" variant={more > 0 ? 'outline' : 'default'} onClick={() => showPage('dashboard')}>Dashboard</Button>
        </div>
      </Shell>
    );
  }

  if (!current) return null;

  return (
    <Shell>
      <div className="flex justify-between items-center mb-2 text-sm text-muted-foreground">
        <span>Word {idx + 1} of {queue.length} · {due.length.toLocaleString('en-US')} due in total</span>
        <ExitButton onClick={() => finish(saved, recalled)} />
      </div>
      <Progress value={(idx / queue.length) * 100} aria-label="Progress in this batch" className="h-1.5 mb-6" />

      <div className="rounded-lg border border-border bg-card p-6 mb-4 min-h-[16rem] text-center">
        <p className="text-sm text-muted-foreground mb-3">What is the Thai for…</p>
        <p className="font-serif text-3xl leading-snug">{current.en}</p>
        <p className="text-sm text-muted-foreground mt-2">{topicEn(current.topic)}</p>
        <div aria-live="polite">
          {revealed && (
            <div className="mt-5 border-t border-border pt-5">
              <div className="flex items-center justify-center gap-3">
                <span lang="th" className="font-thai-display text-4xl">{current.thai}</span>
                <SpeakButton text={current.thai} />
              </div>
              {showRomaji && current.rom && <p className="text-base italic text-muted-foreground mt-1">{current.rom}</p>}
              {current.ex && <p lang="th" className="text-lg mt-3">{current.ex}</p>}
            </div>
          )}
        </div>
      </div>

      {!revealed
        ? <Button ref={showRef} size="lg" className="w-full min-h-12 text-base" onClick={reveal}>Show answer</Button>
        : (
          <div ref={gradeRef} tabIndex={-1} role="group" aria-label="Did you recall it?" className="grid grid-cols-2 gap-2 outline-none">
            <Button size="lg" variant="outline" aria-disabled={!!saveState} className="min-h-12 text-base aria-disabled:opacity-50" onClick={() => grade(false)}>✗ Forgot</Button>
            <Button size="lg" aria-disabled={!!saveState} className="min-h-12 text-base aria-disabled:opacity-50" onClick={() => grade(true)}>✓ Got it</Button>
          </div>
        )}
      <p role="status" className="text-sm text-muted-foreground mt-3">
        {saveState === 'saving' ? 'Saving your answer…'
          : saveState === 'failed' ? 'We couldn’t confirm that this answer was saved. Choose “Try again” below, or “Stop trying” to move on. A request that was already sent may still go through.'
          : `${saved ? `${saved} word${saved === 1 ? '' : 's'} saved. ` : ''}You can exit at any time.`}
      </p>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="max-w-[640px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-4">
        Spaced <em className="text-primary-ink not-italic font-medium">Review</em>
      </h1>
      {children}
    </div>
  );
}
