import { useRef, useState } from 'react';
import { useQuestionFocus } from '@/lib/useQuestionFocus.js';
import { MISTAKE_SENTENCES } from '../data/mistakeHunter.js';
import ExitButton from '@/components/ExitButton';
import { Button } from '@/components/ui/button';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import AnswerFeedback from '@/components/AnswerFeedback.jsx';
import ChoiceButton from '@/components/ChoiceButton.jsx';
import ResumeCard from '@/components/ResumeCard.jsx';
import LookUp from '@/components/LookUp.jsx';
import { shuffle } from '@/lib/random.js';
import { addMistake } from '@/lib/mistakes.js';
import { useRound } from '@/lib/useRound.js';
import { logStudy } from '@/lib/activity.js';

const ROUND_SIZE = 20;

function buildRound() {
  const pool = shuffle([...MISTAKE_SENTENCES]);
  return pool.slice(0, Math.min(ROUND_SIZE, pool.length));
}

const CATEGORY_LABELS = {
  'classifier':       'Classifier',
  'negation':         'Negation',
  'adjective-order':  'Adjective order',
  'aspect-marker':    'Aspect marker',
  'question-particle':'Question particle',
};

// ── Round summary ────────────────────────────────────────────────
function RoundSummary({ questions, results, onPlayAgain }) {
  const correct = results.filter(r => r.firstCorrect).length;
  const total   = results.length;
  const pct     = Math.round((correct / total) * 100);

  const byCat = {};
  results.forEach((r, i) => {
    const cat = questions[i].category;
    if (!byCat[cat]) byCat[cat] = { correct: 0, total: 0 };
    byCat[cat].total++;
    if (r.firstCorrect) byCat[cat].correct++;
  });

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h2 className="text-3xl font-serif font-normal mb-1">Round complete!</h2>
      <div className="text-2xl font-bold text-primary-ink mb-6">
        {correct}/{total} <span className="text-base font-normal text-muted-foreground">({pct}%)</span>
      </div>

      <div className="border border-border rounded-lg bg-card p-4 mb-6">
        <div className="text-xs font-semibold text-muted-foreground mb-3">
          By category
        </div>
        <div className="flex flex-col gap-2">
          {Object.entries(byCat).map(([cat, { correct: c, total: t }]) => (
            <div key={cat} className="flex items-center gap-3">
              <span className="text-sm text-foreground w-36 shrink-0">{CATEGORY_LABELS[cat] || cat}</span>
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${Math.round((c / t) * 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground w-10 text-right">{c}/{t}</span>
            </div>
          ))}
        </div>
      </div>

      <Button onClick={onPlayAgain}>Play again</Button>
    </div>
  );
}

// ── Instructions screen ──────────────────────────────────────────
function IntroScreen({ onStart, showPage, resume }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Mistake <em className="text-primary-ink not-italic font-medium">Hunter</em>
      </h1>
      <div className="h-px bg-border my-4" />
      <p className="text-sm text-muted-foreground leading-relaxed mb-2">
        Each sentence contains exactly one grammar error — a wrong classifier, misplaced negation,
        bad adjective order, and so on. Tap the word you think is wrong, then read why. Each round
        has up to {ROUND_SIZE} sentences across several error types.
      </p>
      {resume}
      {showPage && (
        <p className="text-xs text-muted-foreground mb-6">
          Want a refresher first?{' '}
          <button
            className="underline underline-offset-4 py-1 hover:text-foreground transition-colors"
            onClick={() => showPage('grammar')}
          >
            Browse the Grammar guide
          </button>
          .
        </p>
      )}
      <Button onClick={onStart}>Start →</Button>
    </div>
  );
}

// ── Main game ────────────────────────────────────────────────────
export default function MistakeHunterPage({ showPage }) {
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent]     = useState(0);
  const [score, setScore]         = useState(0);
  const [tapped, setTapped]       = useState(null); // index tapped, or null
  const [results, setResults]     = useState([]);
  const [phase, setPhase]         = useState('intro'); // 'intro' | 'playing' | 'done'
  const nextRef = useRef(null);
  useScrollTopOnChange(phase);

  const restore = (r) => {
    setQuestions(r.questions);
    setCurrent(r.idx);
    setScore(r.score);
    setTapped(r.tapped);
    setResults(r.results);
    setPhase('playing');
  };
  const round = useRound(
    'mistake-hunter',
    phase === 'playing' ? { questions, idx: current, score, tapped, results } : null,
    restore,
  );
  useQuestionFocus(nextRef, tapped !== null, phase === 'playing' ? current : null);

  const handleStart = () => {
    setQuestions(buildRound());
    setCurrent(0);
    setScore(0);
    setTapped(null);
    setResults([]);
    setPhase('playing');
  };

  const handleExit = () => { round.refresh(); setPhase('intro'); };

  const q = questions[current];
  const revealed = tapped !== null;

  const handleTap = (idx) => {
    if (revealed) return;
    const firstCorrect = idx === q.errorIndex;
    if (firstCorrect) setScore(s => s + 1);
    else {
      addMistake({
        id: `hunter:${q.words.join('')}`,
        pattern: CATEGORY_LABELS[q.category] || q.category,
        kind: 'choice',
        prompt: `Which word is wrong? ${q.words.join(' ')}`,
        answer: q.words[q.errorIndex],
        yours: q.words[idx],
        why: `Should be “${q.correction}”. ${q.explanation}`,
        choices: [...new Set(q.words)],
        page: 'mistake-hunter',
      });
    }
    setTapped(idx);
  };

  const handleNext = () => {
    const newResults = [...results, { firstCorrect: tapped === q.errorIndex }];
    if (current + 1 >= questions.length) {
      round.discard();
      logStudy(questions.length);
      setResults(newResults);
      setPhase('done');
    } else {
      setResults(newResults);
      setCurrent(c => c + 1);
      setTapped(null);
    }
  };

  if (phase === 'intro') {
    return (
      <IntroScreen onStart={handleStart} showPage={showPage}
        resume={<ResumeCard round={round.saved} unit="sentence" onResume={round.resume} onDiscard={round.discard} />} />
    );
  }

  if (phase === 'done') {
    return <RoundSummary questions={questions} results={results} onPlayAgain={handleStart} />;
  }

  const progress = (current / questions.length) * 100;
  const catLabel = CATEGORY_LABELS[q.category] || q.category;

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-2xl font-serif font-normal">
          Mistake <em className="text-primary-ink not-italic font-medium">Hunter</em>
        </h1>
        <span className="text-sm font-semibold text-foreground">
          <span className="text-primary-ink">★</span> {score}
        </span>
      </div>
      <div className="mb-2">
        <ExitButton onClick={handleExit} label="Save and exit" />
      </div>

      {/* Progress bar */}
      <div className="flex items-center gap-2 mb-6">
        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {current + 1} / {questions.length}
        </span>
      </div>

      {/* Instruction card */}
      <div role="group" aria-label="Question" data-question tabIndex={-1} className="border border-border rounded-lg bg-card p-5 mb-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs font-semibold text-muted-foreground flex-1">
            Tap the mistake
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
            {catLabel}
          </span>
        </div>

        {/* Words: the error keeps its place, marked with text as well as colour */}
        <div className="flex flex-wrap gap-2">
          {q.words.map((word, i) => (
            <ChoiceButton
              key={i}
              lang="th"
              className="w-auto text-xl font-medium"
              state={!revealed ? 'idle' : i === q.errorIndex ? 'correct' : i === tapped ? 'wrong' : 'other'}
              picked={i === tapped}
              onClick={() => handleTap(i)}
            >
              {word}
            </ChoiceButton>
          ))}
        </div>
      </div>

      {revealed && (
        <>
          <AnswerFeedback
            kind={tapped === q.errorIndex ? 'correct' : 'wrong'}
            title={tapped === q.errorIndex ? 'Correct, you found it' : 'Incorrect, the mistake was elsewhere'}
          >
            <p>
              Change <span lang="th" className="font-semibold line-through">{q.words[q.errorIndex]}</span> to{' '}
              <span lang="th" className="font-semibold">{q.correction}</span>.
            </p>
            <p>{q.explanation}</p>
          </AnswerFeedback>
          <Button ref={nextRef} size="lg" className="w-full mb-3" onClick={handleNext}>
            {current + 1 >= questions.length ? 'See results' : 'Next sentence'}
          </Button>
          <LookUp from="mistake-hunter" fromLabel={`Mistake Hunter, sentence ${current + 1}`} showPage={showPage}
            links={q.category === 'classifier'
              ? [{ page: 'classifiers', label: 'Classifier reference' }]
              : [{ page: 'grammar', label: 'Grammar guide' }]} />
        </>
      )}
    </div>
  );
}
