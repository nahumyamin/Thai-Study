import { useRef, useState } from 'react';
import { useQuestionFocus } from '@/lib/useQuestionFocus.js';
import { SCRAMBLE_SENTENCES } from '../data/scramble.js';
import { track } from '@/lib/analytics.js';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import ExitButton from '@/components/ExitButton';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import AnswerFeedback from '@/components/AnswerFeedback.jsx';
import OptionGroup from '@/components/OptionGroup.jsx';
import ResumeCard from '@/components/ResumeCard.jsx';
import LookUp from '@/components/LookUp.jsx';
import WordOrder, { OrderComparison } from '@/components/WordOrder.jsx';
import { shuffle } from '@/lib/random.js';
import { addMistake } from '@/lib/mistakes.js';
import { useRound } from '@/lib/useRound.js';
import { cn } from '@/lib/utils';
import { logStudy } from '@/lib/activity.js';

function scramble(tokens) {
  const a = shuffle(tokens);
  return a.length > 1 && a.join('|') === tokens.join('|') ? scramble(tokens) : a;
}

// A closing time word may also open the sentence (see the grammar tips), so
// both positions are accepted.
const TIME_WORDS = new Set(['พรุ่งนี้', 'เมื่อวาน', 'วันนี้', 'ตอนนี้', 'ทุกวัน', 'คืนนี้']);
function isRightOrder(attempt, tokens) {
  if (attempt.join(' ') === tokens.join(' ')) return true;
  const last = tokens[tokens.length - 1];
  return TIME_WORDS.has(last) && attempt.join(' ') === [last, ...tokens.slice(0, -1)].join(' ');
}

// ── Setup screen ──────────────────────────────────────────────────
function SetupScreen({ count, setCount, mode, setMode, onStart, showPage, resume }) {
  return (
    <div className="max-w-[640px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Word <em className="text-primary-ink not-italic font-medium">Scramble</em>
      </h1>
      <Separator className="mb-4" />
      <p className="text-base text-muted-foreground leading-relaxed mb-6">
        Put scrambled Thai words into the correct sentence order. Every answer comes with the grammar
        point behind it, and you can retry a wrong order as often as you like.
      </p>
      {resume}
      <div className="space-y-6">
        <OptionGroup
          label="Sentence length"
          value={count}
          onChange={setCount}
          options={[
            { value: 5, label: 'Easy · about 5 words' },
            { value: 10, label: 'Medium · about 8 words' },
            { value: 15, label: 'Hard · 10 or more words' },
          ]}
        />
        <OptionGroup
          label="How to answer"
          value={mode}
          onChange={setMode}
          options={[{ value: 'drag', label: 'Arrange the words' }, { value: 'type', label: 'Type it out' }]}
          hint={mode === 'type' ? 'You will need a Thai keyboard. Put a space between words.' : 'Works with mouse, touch or keyboard.'}
        />
        <Button size="lg" className="w-full min-h-12 text-base" onClick={onStart}>Start · 5 sentences</Button>
      </div>
      <p className="text-sm text-muted-foreground mt-6">
        Want a refresher first?{' '}
        <button className="underline underline-offset-4 cursor-pointer" onClick={() => showPage('grammar')}>Browse the grammar guide</button>
      </p>
    </div>
  );
}

// ── Play screen ───────────────────────────────────────────────────
// `state` lives in the page so the round can be saved and resumed.
function PlayScreen({ round, setRound, onFinish, onExit, showPage }) {
  const { questions, idx, words, input, checked, first, scores, mode } = round;
  const patch = (p) => setRound(r => ({ ...r, ...p }));
  const actionRef = useRef(null);
  const sentence = questions[idx];
  const isLast = idx === questions.length - 1;

  useQuestionFocus(actionRef, !!checked, idx);

  const handleCheck = () => {
    const attempt = mode === 'drag' ? words : input.trim().split(/\s+/);
    // Typed answers are judged on the text, not on where the spaces are
    const ok = isRightOrder(attempt, sentence.tokens) ||
      (mode === 'type' && attempt.join('') === sentence.tokens.join(''));
    const result = { ok, attempt };
    patch({ checked: result, first: first ?? result });
    if (!ok) {
      addMistake({
        id: `order:${sentence.thai}`,
        pattern: 'Word order',
        kind: 'order',
        prompt: sentence.en,
        answer: sentence.thai,
        yours: attempt.join(' '),
        why: sentence.rule,
        tokens: sentence.tokens,
        page: 'scramble',
      });
    }
  };

  const handleNext = () => {
    const result = { ok: first.ok, answer: first.attempt.join(' '), solved: checked.ok };
    const nextScores = [...scores, result];
    if (isLast) { onFinish(nextScores); return; }
    patch({ scores: nextScores, idx: idx + 1, words: questions[idx + 1].scrambled, input: '', checked: null, first: null });
  };

  const retried = first && !first.ok;

  return (
    <div className="max-w-[800px] mx-auto px-5 py-8">
      <h1 className="sr-only">Word Scramble</h1>
      <div className="flex justify-between items-center mb-2 text-sm text-muted-foreground">
        <span>Sentence {idx + 1} of {questions.length} · <strong className="text-foreground">{scores.filter(s => s.ok).length} right first time</strong></span>
        <ExitButton onClick={onExit} label="Save and exit" />
      </div>
      <Progress value={(idx / questions.length) * 100} aria-label="Round progress" className="h-1.5 mb-6" />

      <div className="border border-border rounded-lg p-5 md:p-6 bg-card mb-4">
        <h2 data-question tabIndex={-1} className="text-lg text-foreground mb-4">“{sentence.en}”</h2>
        {mode === 'drag' ? (
          <WordOrder key={idx} words={words} onChange={w => patch({ words: w })} disabled={!!checked} />
        ) : (
          <>
            <label htmlFor="scramble-input" className="block text-sm text-muted-foreground mb-1.5">Type the sentence in Thai</label>
            <input
              id="scramble-input"
              type="text"
              lang="th"
              value={input}
              onChange={e => patch({ input: e.target.value })}
              readOnly={!!checked}
              className="w-full px-3 py-2.5 text-lg border-2 border-input rounded-lg bg-background read-only:bg-muted"
              onKeyDown={e => { if (e.key === 'Enter' && !checked && input.trim()) { e.preventDefault(); handleCheck(); } }}
              autoFocus
            />
          </>
        )}
      </div>

      {checked && (
        <AnswerFeedback kind={checked.ok ? 'correct' : 'wrong'} title={checked.ok ? undefined : 'Not the expected order'}>
          {!checked.ok && (
            <div>
              <p className="mb-1.5">Your order:</p>
              <OrderComparison attempt={checked.attempt} answer={sentence.tokens} />
            </div>
          )}
          <p>{checked.ok ? 'The sentence' : 'Expected order'}: <span lang="th" className="font-semibold text-lg">{sentence.thai}</span></p>
          {sentence.rule && <p><strong>Why:</strong> {sentence.rule}</p>}
        </AnswerFeedback>
      )}
      {retried && !checked && (
        <div className="mb-4 rounded-lg border border-border p-4">
          <p className="text-sm text-muted-foreground mb-2">Your first try, for comparison:</p>
          <OrderComparison attempt={first.attempt} answer={sentence.tokens} />
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-3">
        {!checked ? (
          <Button size="lg" onClick={handleCheck} disabled={mode === 'type' && !input.trim()}>Check order</Button>
        ) : (
          <>
            <Button ref={actionRef} size="lg" onClick={handleNext}>{isLast ? 'See results' : 'Next sentence'}</Button>
            {!checked.ok && (
              <Button size="lg" variant="outline" onClick={() => patch({ checked: null, words: mode === 'drag' ? checked.attempt : words })}>
                Try this one again
              </Button>
            )}
          </>
        )}
      </div>
      {checked && (
        <LookUp from="scramble" fromLabel={`Scramble, sentence ${idx + 1}`} showPage={showPage}
          links={[{ page: 'grammar', label: 'Grammar guide' }]} />
      )}
    </div>
  );
}

// ── Results screen ────────────────────────────────────────────────
function ResultsScreen({ sentences, scores, onPlayAgain }) {
  const correct = scores.filter(s => s.ok).length;
  const total = scores.length;
  const pct = Math.round((correct / total) * 100);

  return (
    <div className="max-w-[800px] mx-auto px-5 py-8">
      <div className="flex items-baseline gap-3 mb-1">
        <h2 className="text-3xl font-serif font-normal">Results</h2>
        <span className="text-2xl font-semibold text-primary-ink">{correct}/{total}</span>
        <span className="text-sm text-muted-foreground">({pct}%)</span>
      </div>
      <Separator className="mb-6" />

      <div className="flex flex-col gap-3 mb-8">
        {sentences.map((s, i) => {
          const sc = scores[i];
          return (
            <div
              key={i}
              className={cn(
                'p-4 rounded-lg border border-border bg-card border-l-4',
                sc.ok ? 'border-l-green-500' : 'border-l-red-500',
              )}
            >
              <div className="flex items-start gap-3">
                <span className={cn('font-bold text-base shrink-0 mt-0.5', sc.ok ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400')}>
                  {sc.ok ? '✓' : '✗'}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground mb-1">{s.en}</div>
                  <div lang="th" className="text-lg font-medium text-foreground">{s.thai}</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {sc.ok ? 'Right first time' : sc.solved ? 'Solved on a retry' : 'Not solved yet'}
                  </div>
                  {!sc.ok && sc.answer && (
                    <div className="mt-1.5 text-sm text-muted-foreground">
                      First try: <span lang="th" className="font-medium text-foreground">{sc.answer}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Button onClick={onPlayAgain}>Play again</Button>
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────
export default function ScramblePage({ showPage }) {
  const [phase, setPhase] = useState('setup');
  useScrollTopOnChange(phase);
  const [count, setCount] = useState(5);
  const [mode, setMode] = useState('drag');
  const [play, setPlay] = useState(null);
  const [finalScores, setFinalScores] = useState([]);

  const restore = (r) => { setPlay(r); setPhase('playing'); };
  const saved = useRound('scramble', phase === 'playing' ? play : null, restore);

  const handleStart = () => {
    const pool = SCRAMBLE_SENTENCES.filter(s => s.difficulty === count);
    const questions = shuffle(pool).slice(0, 5).map(s => {
      const tokens = s.thai.split(' ');
      return { ...s, tokens, scrambled: scramble(tokens) };
    });
    setPlay({ questions, idx: 0, words: questions[0].scrambled, input: '', checked: null, first: null, scores: [], mode });
    setPhase('playing');
    track('game_start', { game: 'scramble', difficulty: count, mode });
  };

  if (phase === 'setup') return (
    <SetupScreen
      count={count} setCount={setCount} mode={mode} setMode={setMode} onStart={handleStart} showPage={showPage}
      resume={<ResumeCard round={saved.saved} unit="sentence" onResume={saved.resume} onDiscard={saved.discard} />}
    />
  );
  if (phase === 'playing') return (
    <PlayScreen round={play} setRound={setPlay} showPage={showPage}
      onExit={() => { saved.refresh(); setPhase('setup'); }}
      onFinish={scores => {
        saved.discard();
        logStudy(scores.length);
        setFinalScores(scores);
        setPhase('results');
        const correct = scores.filter(s => s.ok).length;
        track('game_complete', { game: 'scramble', correct, total: scores.length, pct: Math.round((correct / scores.length) * 100), mode });
      }} />
  );
  return (
    <ResultsScreen sentences={play.questions} scores={finalScores} onPlayAgain={() => setPhase('setup')} />
  );
}
