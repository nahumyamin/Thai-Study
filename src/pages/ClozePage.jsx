import { useState, useRef, useEffect } from 'react';
import { useQuestionFocus } from '@/lib/useQuestionFocus.js';
import { allVocab } from '../data/vocab.js';
import { track } from '@/lib/analytics.js';
import { useRoundCredit } from '@/lib/useRoundCredit.js';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import ExitButton from '@/components/ExitButton';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import AnswerFeedback from '@/components/AnswerFeedback.jsx';
import OptionGroup from '@/components/OptionGroup.jsx';
import TopicPicker from '@/components/TopicPicker.jsx';
import ResumeCard from '@/components/ResumeCard.jsx';
import GuestNotice from '@/components/GuestNotice.jsx';
import LookUp from '@/components/LookUp.jsx';
import { shuffle } from '@/lib/random.js';
import { useStored } from '@/lib/storage.js';
import { useCustomLists } from '@/lib/customLists.js';
import { selectionKey, wordsFor } from '@/lib/wordSelection.js';
import { addMistake, vocabMistake } from '@/lib/mistakes.js';
import { useRound } from '@/lib/useRound.js';
import { cn } from '@/lib/utils';

// Only words whose example sentence contains the word verbatim can be "blanked".
const CLOZE_POOL = allVocab.filter(w => w.ex && w.thai && w.ex.includes(w.thai));

// Split an example sentence into [before, after] around the first occurrence of the target.
function blankParts(word) {
  const i = word.ex.indexOf(word.thai);
  return [word.ex.slice(0, i), word.ex.slice(i + word.thai.length)];
}

const STREAK_MSGS = { 5: '5 in a row', 10: '10 in a row!', 20: '20 in a row!!' };

export default function ClozePage({ starred, showRomaji = true, showPage }) {
  const credit = useRoundCredit();
  const { lists } = useCustomLists();
  const startTime = useRef(null);
  const nextRef = useRef(null);

  const [screen, setScreen] = useState('setup');
  useScrollTopOnChange(screen);
  const [selection, setSelection] = useStored(selectionKey('cloze'), []);
  const [count, setCount] = useStored('thai-study-cloze-count', 10);

  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState([]);
  const [answer, setAnswer] = useState(null); // null | { kind, given? }
  const [typed, setTyped] = useState('');
  const [streak, setStreak] = useState(0);
  const [toast, setToast] = useState(null);

  function restore(r) {
    setQuestions(r.questions);
    setIdx(r.idx);
    setScore(r.score);
    setMissed(r.missed);
    setAnswer(r.answer);
    setTyped(r.typed ?? '');
    setStreak(r.streak ?? 0);
    startTime.current = Date.now();
    credit.reset(r.credit);
    setScreen('play');
  }
  const round = useRound(
    'cloze',
    screen === 'play' && questions.length ? { questions, idx, score, missed, answer, typed, streak, credit: credit.value } : null,
    (r) => restore(r),
  );

  const pool = wordsFor(selection, { starred, lists }, CLOZE_POOL);
  const roundSize = count > 0 ? Math.min(count, pool.length) : pool.length;

  const begin = (words) => {
    setQuestions(words);
    setIdx(0);
    setScore(0);
    setMissed([]);
    setAnswer(null);
    setTyped('');
    setStreak(0);
    setToast(null);
    setScreen('play');
    startTime.current = Date.now();
    credit.reset();
    track('cloze_start', { topic: selection.join(',') || 'all', count: words.length });
  };

  const settle = (kind, given) => {
    if (answer) return;
    const word = questions[idx];
    setAnswer({ kind, given });
    credit.add(word, kind);
    if (kind === 'correct') {
      const run = streak + 1;
      setScore(s => s + 1);
      setStreak(run);
      if (STREAK_MSGS[run]) {
        setToast(STREAK_MSGS[run]);
        setTimeout(() => setToast(null), 2000);
      }
      return;
    }
    setMissed(m => [...m, word]);
    setStreak(0);
    if (kind === 'wrong') addMistake(vocabMistake(word, null, given, 'cloze'));
  };

  const submit = () => {
    const word = questions[idx];
    const val = typed.trim();
    if (!val) return;
    settle(val === word.thai || val.toLowerCase() === word.rom.toLowerCase() ? 'correct' : 'wrong', val);
  };

  const next = () => {
    if (idx + 1 >= questions.length) {
      round.discard();
      setScreen('results');
      return;
    }
    setIdx(i => i + 1);
    setAnswer(null);
    setTyped('');
  };

  useQuestionFocus(nextRef, !!answer, screen === 'play' ? idx : null);

  useEffect(() => {
    if (screen !== 'results' || questions.length === 0) return;
    const secs = startTime.current ? Math.round((Date.now() - startTime.current) / 1000) : 0;
    credit.finish('cloze', questions.length, secs);
    track('cloze_complete', {
      score,
      total: questions.length,
      pct: Math.round((score / questions.length) * 100),
      topic: selection.join(',') || 'all',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  if (screen === 'setup') {
    return (
      <Shell>
        <p className="text-base text-muted-foreground mb-6 leading-relaxed">
          A word is removed from an example sentence. Fill in the blank from context: producing a word
          inside a real sentence builds stronger recall than isolated lists.
        </p>
        <ResumeCard round={round.saved} unit="sentence" onResume={round.resume} onDiscard={round.discard} />
        <GuestNotice showPage={showPage} />
        <div className="space-y-6">
          <OptionGroup
            label="Sentences"
            value={count}
            onChange={setCount}
            options={[10, 20, 30, 0].map(n => ({ value: n, label: n === 0 ? 'All' : String(n) }))}
          />
          <Button size="lg" className="w-full min-h-12 text-base" onClick={() => begin(shuffle(pool).slice(0, roundSize))} disabled={pool.length < 1}>
            {pool.length < 1 ? 'No sentences for this selection' : `Start · ${roundSize} sentence${roundSize === 1 ? '' : 's'}`}
          </Button>
          <TopicPicker selection={selection} onChange={setSelection} starred={starred} source={CLOZE_POOL} wordCount={pool.length} unit="sentences" />
        </div>
        <p className="text-sm text-muted-foreground mt-6">
          Only words that appear in their own example sentence can be used here, so counts are lower than in Flashcards.
        </p>
      </Shell>
    );
  }

  if (screen === 'results') {
    const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
    const msg = pct >= 90 ? 'Excellent! You know these words in context.' :
      pct >= 70 ? 'Good work! Review the ones you missed.' :
      pct >= 50 ? 'Getting there. Focus on the missed words.' :
      'Keep practising. Context makes words stick.';
    return (
      <Shell>
        <div className="font-serif text-6xl text-primary-ink my-4 leading-none">{score}/{questions.length}</div>
        <p className="text-base text-foreground mb-6 leading-relaxed">{pct}% correct. {msg}</p>
        {missed.length > 0 && (
          <div className="mb-6">
            <h2 className="text-lg font-semibold mb-2">Words to review ({missed.length})</h2>
            {missed.map((w, i) => (
              <div key={i} className="flex flex-wrap items-baseline gap-x-3 py-2 border-b border-border text-base">
                <span lang="th" className="font-thai-display text-foreground min-w-[6rem]">{w.thai}</span>
                <span className="text-muted-foreground">{showRomaji ? `${w.rom} — ${w.en}` : w.en}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2 flex-wrap">
          {missed.length > 0 && <Button size="lg" className="flex-1" onClick={() => begin(shuffle(missed))}>Retry missed</Button>}
          <Button size="lg" variant={missed.length ? 'outline' : 'default'} className="flex-1" onClick={() => setScreen('setup')}>New round</Button>
        </div>
      </Shell>
    );
  }

  const q = questions[idx];
  if (!q) return null;
  const [before, after] = blankParts(q);

  return (
    <Shell>
      {toast && (
        <div role="status" className="fixed top-20 left-0 right-0 flex justify-center z-[300] pointer-events-none">
          <div className="animate-streak-toast px-5 py-2.5 rounded-lg bg-foreground text-background font-semibold text-sm shadow-xl">{toast}</div>
        </div>
      )}
      <div className="flex justify-between items-center mb-2 text-sm text-muted-foreground">
        <span>Sentence {idx + 1} of {questions.length} · <strong className="text-foreground">{score} correct</strong></span>
        <ExitButton onClick={() => { round.refresh(); setScreen('setup'); }} label="Save and exit" />
      </div>
      <Progress value={(idx / questions.length) * 100} aria-label="Round progress" className="h-1.5 mb-6" />

      <div role="group" aria-label="Question" data-question tabIndex={-1} className="rounded-lg border border-border bg-card p-6 text-center mb-4">
        <h2 className="text-sm text-muted-foreground mb-3">Fill in the missing word: “{q.en}”</h2>
        <div lang="th" className="font-thai-display text-xl text-foreground">
          {before}
          <span className={cn('inline-block mx-1 px-2 min-w-14 border-b-2 border-foreground text-center', answer && 'font-semibold bg-accent')}>
            {answer ? q.thai : <><span aria-hidden>⋯</span><span className="sr-only">blank</span></>}
          </span>
          {after}
        </div>
      </div>

      <form onSubmit={e => { e.preventDefault(); if (!answer) submit(); }}>
        <label htmlFor="cloze-answer" className="block text-sm text-muted-foreground mb-1.5">Missing word, in Thai or romanized</label>
        <input
          id="cloze-answer"
          key={idx}
          autoFocus
          type="text"
          className="w-full rounded-md border-2 border-input bg-background text-center text-2xl py-3 px-3 read-only:bg-muted"
          value={typed}
          onChange={e => setTyped(e.target.value)}
          readOnly={!!answer}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {!answer && <Button type="submit" size="lg" className="w-full mt-3" disabled={!typed.trim()}>Check</Button>}
      </form>

      {answer ? (
        <>
          <AnswerFeedback kind={answer.kind}>
            <p><span lang="th" className="font-semibold text-lg">{q.thai}</span>{showRomaji && ` (${q.rom})`} means “{q.en}”.</p>
            {answer.kind === 'wrong' && <p>You wrote “{answer.given}”.</p>}
          </AnswerFeedback>
          <Button ref={nextRef} size="lg" className="w-full mb-3" onClick={next}>
            {idx + 1 >= questions.length ? 'See results' : 'Next sentence'}
          </Button>
          <LookUp from="cloze" fromLabel={`Fill the Blank, sentence ${idx + 1}`} showPage={showPage}
            links={[{ page: 'passages', label: 'Find it in a passage', opts: { q: q.thai } }, { page: 'grammar', label: 'Grammar guide' }]} />
        </>
      ) : (
        <button type="button" className="w-full text-sm text-muted-foreground py-3 mt-1 underline underline-offset-4 cursor-pointer" onClick={() => settle('skipped')}>
          Skip and show the answer
        </button>
      )}
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Fill the <em className="text-primary-ink not-italic font-medium">Blank</em>
      </h1>
      <Separator className="mb-6" />
      <div className="max-w-[600px]">{children}</div>
    </div>
  );
}
