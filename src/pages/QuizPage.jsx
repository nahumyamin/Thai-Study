import { useState, useRef, useEffect } from 'react';
import { useQuestionFocus } from '@/lib/useQuestionFocus.js';
import { allVocab } from '../data/vocab.js';
import { track } from '@/lib/analytics.js';
import { useRoundCredit } from '@/lib/useRoundCredit.js';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import ExitButton from '@/components/ExitButton';
import AnswerFeedback from '@/components/AnswerFeedback.jsx';
import ChoiceButton from '@/components/ChoiceButton.jsx';
import OptionGroup from '@/components/OptionGroup.jsx';
import TopicPicker from '@/components/TopicPicker.jsx';
import ResumeCard from '@/components/ResumeCard.jsx';
import GuestNotice from '@/components/GuestNotice.jsx';
import SpeakButton from '@/components/SpeakButton.jsx';
import LookUp from '@/components/LookUp.jsx';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import { shuffle } from '@/lib/random.js';
import { speakThai } from '@/lib/speech.js';
import { useStored } from '@/lib/storage.js';
import { useCustomLists } from '@/lib/customLists.js';
import { selectionKey, wordsFor } from '@/lib/wordSelection.js';
import { addMistake, vocabMistake } from '@/lib/mistakes.js';
import { useRound } from '@/lib/useRound.js';

const STREAK_MSGS = { 5: '5 in a row', 10: '10 in a row!', 20: '20 in a row!!' };

// Never offer two options with the same meaning: both would be right.
function getWrongChoices(correct, pool, count = 3) {
  const seen = new Set([correct.thai, correct.en.toLowerCase()]);
  const out = [];
  const take = (words) => {
    for (const w of shuffle(words)) {
      if (out.length === count) return;
      if (seen.has(w.thai) || seen.has(w.en.toLowerCase())) continue;
      seen.add(w.thai);
      seen.add(w.en.toLowerCase());
      out.push(w);
    }
  };
  take(pool);
  if (out.length < count) take(allVocab);
  return out;
}

export default function QuizPage({ starred, showRomaji = true, showPage }) {
  const credit = useRoundCredit();
  const { lists } = useCustomLists();
  const startTime = useRef(null);
  const nextRef = useRef(null);
  const [screen, setScreen] = useState('setup');
  useScrollTopOnChange(screen);

  const [selection, setSelection] = useStored(selectionKey('quiz'), []);
  const [count, setCount] = useStored('thai-study-quiz-count', 10);
  const [mode, setMode] = useStored('thai-study-quiz-mode', 'mc');

  const [questions, setQuestions] = useState([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState([]);
  // null | { kind: 'correct'|'wrong'|'skipped', given?: string }
  const [answer, setAnswer] = useState(null);
  const [typed, setTyped] = useState('');
  const [streak, setStreak] = useState(0);
  const [toast, setToast] = useState(null);

  function restore(r) {
    setQuestions(r.questions);
    setIdx(r.idx);
    setScore(r.score);
    setMissed(r.missed);
    setAnswer(r.answer);
    setMode(r.mode);
    setStreak(r.streak ?? 0);
    setTyped(r.typed ?? '');
    startTime.current = Date.now();
    credit.reset(r.credit);
    setScreen('quiz');
  }

  const round = useRound(
    'quiz',
    screen === 'quiz' && questions.length ? { questions, idx, score, missed, answer, mode, streak, typed, credit: credit.value } : null,
    (r) => restore(r),
  );

  const pool = wordsFor(selection, { starred, lists });
  const roundSize = count > 0 ? Math.min(count, pool.length) : pool.length;

  const begin = (words) => {
    const qs = words.map(word => ({
      word,
      choices: shuffle([word, ...getWrongChoices(word, pool.length >= 4 ? pool : allVocab)]),
    }));
    setQuestions(qs);
    setIdx(0);
    setScore(0);
    setMissed([]);
    setAnswer(null);
    setTyped('');
    setStreak(0);
    setToast(null);
    setScreen('quiz');
    startTime.current = Date.now();
    credit.reset();
    track('quiz_start', { topic: selection.join(',') || 'all', count: qs.length, mode });
  };

  const settle = (kind, given) => {
    if (answer) return;
    const { word, choices } = questions[idx];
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
    setStreak(0);
    setMissed(m => [...m, word]);
    if (kind === 'wrong') addMistake(vocabMistake(word, choices.map(c => c.thai), given, 'quiz'));
  };

  const submitTyped = () => {
    const word = questions[idx].word;
    const val = typed.trim();
    if (!val) return;
    const ok = val === word.thai || val.toLowerCase() === word.rom.toLowerCase();
    settle(ok ? 'correct' : 'wrong', val);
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

  const exit = () => {
    window.speechSynthesis?.cancel();
    round.refresh();
    setScreen('setup');
  };

  // Move focus to Next, so Enter continues without a trip through the page
  useQuestionFocus(nextRef, !!answer, screen === 'quiz' ? idx : null);

  useEffect(() => {
    if (screen !== 'results' || questions.length === 0) return;
    track('quiz_complete', {
      score,
      total: questions.length,
      pct: Math.round((score / questions.length) * 100),
      topic: selection.join(',') || 'all',
      mode,
    });
    const secs = startTime.current ? Math.round((Date.now() - startTime.current) / 1000) : 0;
    credit.finish('quiz', questions.length, secs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Listen mode: play the word when its question appears
  useEffect(() => {
    if (mode !== 'listen' || screen !== 'quiz' || !questions[idx]) return;
    const t = setTimeout(() => speakThai(questions[idx].word.thai), 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, mode, screen]);

  if (screen === 'setup') {
    return (
      <Shell>
        <p className="text-base text-muted-foreground mb-6 leading-relaxed">
          Test your recall. Your last settings are kept, so you can go straight to Start.
        </p>
        <ResumeCard round={round.saved} onResume={round.resume} onDiscard={round.discard} />
        <GuestNotice showPage={showPage} />

        <div className="space-y-6">
          <OptionGroup
            label="Questions"
            value={count}
            onChange={setCount}
            options={[10, 20, 30, 0].map(n => ({ value: n, label: n === 0 ? 'All' : String(n) }))}
          />
          <OptionGroup
            label="Mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'mc', label: 'Multiple choice' },
              { value: 'type', label: 'Type the word' },
              { value: 'listen', label: 'Listen and choose' },
            ]}
            hint={mode === 'type' ? 'Answer in Thai script or in the site’s romanized spelling.' : mode === 'listen' ? 'Needs a Thai voice on your device.' : undefined}
          />
          <Button size="lg" className="w-full min-h-12 text-base" onClick={() => begin(shuffle(pool).slice(0, roundSize))} disabled={pool.length < 1}>
            {pool.length < 1 ? 'No words selected' : `Start quiz · ${roundSize} question${roundSize === 1 ? '' : 's'}`}
          </Button>
          <TopicPicker selection={selection} onChange={setSelection} starred={starred} wordCount={pool.length} />
        </div>

        <p className="text-sm text-muted-foreground mt-6">
          Want to see the words first?{' '}
          <button className="underline underline-offset-4 cursor-pointer" onClick={() => showPage('cards')}>Open Flashcards</button>
        </p>
      </Shell>
    );
  }

  if (screen === 'results') {
    const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
    const msg = pct >= 90 ? 'Excellent! You really know this material.' :
      pct >= 70 ? 'Good work! Review the missed words to improve further.' :
      pct >= 50 ? 'Getting there. Focus on the words you missed.' :
      'Keep practising. Repetition is how these stick.';
    return (
      <Shell>
        <div className="font-serif text-6xl text-primary-ink my-4 leading-none">{score}/{questions.length}</div>
        <p className="text-base text-foreground mb-6 leading-relaxed">{pct}% correct. {msg}</p>
        {missed.length > 0 && (
          <div className="mb-6">
            <h2 className="text-lg font-semibold mb-2">Words to review ({missed.length})</h2>
            {missed.map((w, i) => (
              <div key={i} className="flex flex-wrap items-baseline gap-x-3 py-2 border-b border-border text-base">
                <span lang="th" className="text-foreground min-w-[6rem]">{w.thai}</span>
                <span className="text-muted-foreground">{showRomaji ? `${w.rom} — ${w.en}` : w.en}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2 flex-wrap">
          {missed.length > 0 && <Button size="lg" className="flex-1" onClick={() => begin(shuffle(missed))}>Retry missed</Button>}
          <Button size="lg" variant={missed.length ? 'outline' : 'default'} className="flex-1" onClick={() => setScreen('setup')}>New quiz</Button>
          {missed.length > 0 && <Button size="lg" variant="ghost" onClick={() => showPage('mistakes')}>Mistake notebook</Button>}
        </div>
      </Shell>
    );
  }

  const q = questions[idx];
  if (!q) return null;
  const { word } = q;
  const picked = answer?.given ? allVocab.find(w => w.thai === answer.given) : null;

  return (
    <Shell>
      {toast && (
        <div role="status" className="fixed top-20 left-0 right-0 flex justify-center z-[300] pointer-events-none">
          <div className="animate-streak-toast px-5 py-2.5 rounded-lg bg-foreground text-background font-semibold text-sm shadow-xl">{toast}</div>
        </div>
      )}
      <div className="flex justify-between items-center mb-2 text-sm text-muted-foreground">
        <span>Question {idx + 1} of {questions.length} · <strong className="text-foreground">{score} correct</strong></span>
        <ExitButton onClick={exit} label="Save and exit" />
      </div>
      <Progress value={(idx / questions.length) * 100} aria-label="Quiz progress" className="h-1.5 mb-6" />

      <div role="group" aria-label="Question" data-question tabIndex={-1} className="rounded-lg border border-border bg-card p-6 text-center mb-4">
        {mode === 'listen' ? (
          <>
            <h2 className="text-sm text-muted-foreground mb-4">Listen and choose the meaning</h2>
            <SpeakButton text={word.thai} size="lg" label="Play the word again" />
            {answer && <div lang="th" className="font-thai-display text-3xl mt-4">{word.thai}</div>}
          </>
        ) : (
          <>
            <h2 className="text-sm text-muted-foreground mb-2">What is the Thai word for</h2>
            <div className="font-serif text-2xl text-foreground leading-snug">{word.en}</div>
            {/* In typed mode the romanization is itself an accepted answer */}
            {showRomaji && word.rom && (mode !== 'type' || answer) && <div className="text-base italic text-muted-foreground mt-1">{word.rom}</div>}
          </>
        )}
      </div>

      {mode === 'type' ? (
        <form onSubmit={e => { e.preventDefault(); if (!answer) submitTyped(); }}>
          <label htmlFor="quiz-answer" className="block text-sm text-muted-foreground mb-1.5">Your answer, in Thai or romanized</label>
          <input
            id="quiz-answer"
            key={idx}
            autoFocus
            className="w-full rounded-md border-2 border-input bg-background text-center text-2xl py-3 px-3 read-only:bg-muted"
            type="text"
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
      ) : (
        <div className={`grid gap-2 ${mode === 'listen' ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {q.choices.map(choice => {
            const right = choice.thai === word.thai;
            const mine = answer?.given === choice.thai;
            const state = !answer ? 'idle' : right ? 'correct' : mine ? 'wrong' : 'other';
            return (
              <ChoiceButton
                key={choice.thai}
                state={state}
                picked={mine}
                lang={mode === 'listen' ? undefined : 'th'}
                className={mode === 'listen' ? 'text-base' : 'text-xl font-thai-display'}
                onClick={() => settle(right ? 'correct' : 'wrong', choice.thai)}
              >
                {mode === 'listen' ? choice.en : choice.thai}
              </ChoiceButton>
            );
          })}
        </div>
      )}

      {answer ? (
        <>
          <AnswerFeedback kind={answer.kind}>
            <p>
              <span lang="th" className="font-semibold text-lg">{word.thai}</span>
              {showRomaji && <> ({word.rom})</>} means “{word.en}”.
            </p>
            {answer.kind === 'wrong' && picked && (
              <p>You chose <span lang="th" className="font-semibold">{picked.thai}</span>{showRomaji && ` (${picked.rom})`}, which means “{picked.en}”.</p>
            )}
            {answer.kind === 'wrong' && !picked && <p>You wrote “{answer.given}”.</p>}
            {word.ex && <p>In a sentence: <span lang="th">{word.ex}</span></p>}
          </AnswerFeedback>
          <Button ref={nextRef} size="lg" className="w-full mb-3" onClick={next}>
            {idx + 1 >= questions.length ? 'See results' : 'Next question'}
          </Button>
          <LookUp
            from="quiz"
            fromLabel={`Quiz, question ${idx + 1}`}
            showPage={showPage}
            links={[
              { page: 'passages', label: 'Find it in a passage', opts: { q: word.thai } },
              { page: 'pronunciation', label: 'Pronunciation guide' },
            ]}
          />
        </>
      ) : (
        <button
          type="button"
          className="w-full text-sm text-muted-foreground py-3 mt-1 underline underline-offset-4 cursor-pointer"
          onClick={() => settle('skipped')}
        >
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
        Thai <em className="text-primary-ink not-italic font-medium">Quiz</em>
      </h1>
      <Separator className="mb-6" />
      <div className="max-w-[600px]">{children}</div>
    </div>
  );
}
