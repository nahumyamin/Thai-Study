import { useRef, useState } from 'react';
import { useQuestionFocus } from '@/lib/useQuestionFocus.js';
import { CLASSIFIER_QUESTIONS } from '../data/classifierDrop.js';
import ExitButton from '@/components/ExitButton';
import { Button } from '@/components/ui/button';
import { useRomaji } from '../context/RomajiContext.jsx';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import AnswerFeedback from '@/components/AnswerFeedback.jsx';
import ChoiceButton from '@/components/ChoiceButton.jsx';
import LookUp from '@/components/LookUp.jsx';
import ResumeCard from '@/components/ResumeCard.jsx';
import { shuffle } from '@/lib/random.js';
import { addMistake } from '@/lib/mistakes.js';
import { useRound } from '@/lib/useRound.js';
import { cn } from '@/lib/utils';
import { logStudy } from '@/lib/activity.js';

const ROUND_SIZE = 30;

// Options are shuffled once here and stored with the question, so they never
// move after an answer.
function buildRound() {
  return shuffle(CLASSIFIER_QUESTIONS).slice(0, ROUND_SIZE)
    .map(q => ({ ...q, options: shuffle([q.correct, ...q.distractors]) }));
}

// ── Round-complete screen ────────────────────────────────────────
function RoundComplete({ score, total, onPlayAgain }) {
  const pct = Math.round((score / total) * 100);
  const grade =
    pct >= 90 ? { label: 'Excellent!', color: 'text-emerald-700 dark:text-emerald-400' } :
    pct >= 70 ? { label: 'Good job!',  color: 'text-primary-ink' } :
               { label: 'Keep practising!', color: 'text-primary-ink' };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 text-center">
      <div className="text-6xl mb-4">🎯</div>
      <h2 className="text-3xl font-serif font-normal mb-1">Round complete!</h2>
      <p className={cn('text-xl font-semibold mb-6', grade.color)}>{grade.label}</p>

      <div className="border border-border rounded-lg bg-card p-6 mb-8 inline-block min-w-[220px]">
        <div className="text-5xl font-bold text-foreground mb-1">
          {score}<span className="text-2xl text-muted-foreground">/{total}</span>
        </div>
        <div className="text-sm text-muted-foreground">{pct}% accuracy</div>
        <div className="mt-4 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="flex justify-center">
        <Button onClick={onPlayAgain}>Play again</Button>
      </div>
    </div>
  );
}

// ── Instructions screen ──────────────────────────────────────────
function IntroScreen({ onStart, showPage, resume }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Classifier <em className="text-primary-ink not-italic font-medium">Drop</em>
      </h1>
      <div className="h-px bg-border my-4" />
      <p className="text-sm text-muted-foreground leading-relaxed mb-2">
        A Thai noun appears with four classifier options. Tap the correct classifier (ลักษณนาม)
        for that noun. There is no timer. Each round has {Math.min(ROUND_SIZE, CLASSIFIER_QUESTIONS.length)} nouns, with an explanation after every answer.
      </p>
      {resume}
      {showPage && (
        <p className="text-xs text-muted-foreground mb-6">
          Want a refresher first?{' '}
          <button
            className="underline underline-offset-4 py-1 hover:text-foreground transition-colors"
            onClick={() => showPage('classifiers')}
          >
            Browse the Numbers &amp; Classifiers guide
          </button>
          .
        </p>
      )}
      <Button onClick={onStart}>Start →</Button>
    </div>
  );
}

// ── Main game ────────────────────────────────────────────────────
export default function ClassifierDropPage({ showPage }) {
  const { showRomaji } = useRomaji();
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent]     = useState(0);
  const [score, setScore]         = useState(0);
  const [streak, setStreak]       = useState(0);
  const [selected, setSelected]   = useState(null); // the chosen option, or null
  const [phase, setPhase]         = useState('intro'); // 'intro' | 'playing' | 'done'
  const nextRef = useRef(null);
  useScrollTopOnChange(phase);

  const restore = (r) => {
    setQuestions(r.questions);
    setCurrent(r.idx);
    setScore(r.score);
    setStreak(r.streak);
    setSelected(r.selected);
    setPhase('playing');
  };
  const round = useRound(
    'classifier-drop',
    phase === 'playing' ? { questions, idx: current, score, streak, selected } : null,
    restore,
  );

  useQuestionFocus(nextRef, !!selected, phase === 'playing' ? current : null);

  const handleStart = () => {
    setQuestions(buildRound());
    setCurrent(0);
    setScore(0);
    setStreak(0);
    setSelected(null);
    setPhase('playing');
  };

  const handleExit = () => { round.refresh(); setPhase('intro'); };

  const q = questions[current];
  const isCorrect = selected === q?.correct;

  const handleChoice = (opt) => {
    if (selected) return;
    setSelected(opt);
    if (opt === q.correct) {
      setScore(s => s + 1);
      setStreak(s => s + 1);
    } else {
      setStreak(0);
      addMistake({
        id: `classifier:${q.noun}`,
        pattern: 'Classifiers',
        kind: 'choice',
        prompt: `Classifier for ${q.noun} (${q.en})`,
        answer: q.correct,
        yours: opt,
        why: q.hint,
        choices: q.options,
        page: 'classifier-drop',
      });
    }
  };

  const handleNext = () => {
    if (current + 1 >= questions.length) {
      round.discard();
      logStudy(questions.length);
      setPhase('done');
    } else {
      setCurrent(current + 1);
      setSelected(null);
    }
  };

  if (phase === 'intro') {
    return (
      <IntroScreen
        onStart={handleStart}
        showPage={showPage}
        resume={<ResumeCard round={round.saved} unit="noun" onResume={round.resume} onDiscard={round.discard} />}
      />
    );
  }

  if (phase === 'done') {
    return <RoundComplete score={score} total={questions.length} onPlayAgain={handleStart} />;
  }

  const progress = ((current) / questions.length) * 100;

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-2xl font-serif font-normal">
          Classifier <em className="text-primary-ink not-italic font-medium">Drop</em>
        </h1>
        <div className="flex items-center gap-3 text-sm">
          <span className="flex items-center gap-1 font-semibold text-foreground">
            <span className="text-primary-ink">★</span> {score}
          </span>
          {streak >= 2 && (
            <span className="flex items-center gap-1 text-primary-ink font-medium">
              🔥 {streak}
            </span>
          )}
        </div>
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

      {/* Noun card */}
      <div role="group" aria-label="Question" data-question tabIndex={-1} className="border border-border rounded-lg bg-card p-6 text-center mb-6">
        <div className="text-xs font-semibold text-muted-foreground mb-3">
          Which classifier?
        </div>
        <div lang="th" className="text-5xl font-medium text-foreground mb-2">{q.noun}</div>
        <div className="text-sm text-muted-foreground">{showRomaji ? `${q.rom} · ${q.en}` : q.en}</div>
      </div>

      {/* 2×2 option grid */}
      <div className="grid grid-cols-2 gap-3">
        {q.options.map(opt => (
          <ChoiceButton
            key={opt}
            lang="th"
            state={!selected ? 'idle' : opt === q.correct ? 'correct' : opt === selected ? 'wrong' : 'other'}
            picked={opt === selected}
            className="min-h-20 text-2xl font-medium"
            onClick={() => handleChoice(opt)}
          >
            {opt}
          </ChoiceButton>
        ))}
      </div>

      {selected && (
        <>
          <AnswerFeedback kind={isCorrect ? 'correct' : 'wrong'}>
            <p>
              The classifier for <span lang="th">{q.noun}</span> is{' '}
              <span lang="th" className="font-semibold text-lg">{q.correct}</span> ({q.correctEn}).
              {!isCorrect && <> You chose <span lang="th" className="font-semibold">{selected}</span>.</>}
            </p>
            <p>{q.hint}</p>
          </AnswerFeedback>
          <Button ref={nextRef} size="lg" className="w-full mb-3" onClick={handleNext}>
            {current + 1 >= questions.length ? 'See results' : 'Next noun'}
          </Button>
          <LookUp
            from="classifier-drop"
            fromLabel={`Classifier Drop, noun ${current + 1}`}
            showPage={showPage}
            links={[{ page: 'classifiers', label: 'Classifier reference' }]}
          />
        </>
      )}
    </div>
  );
}
