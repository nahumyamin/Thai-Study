import { useState, useEffect, useRef } from 'react';

// Charmonman, Srisakdi, Mali, Chonburi are only needed for this game page
const GAME_FONTS_URL = 'https://fonts.googleapis.com/css2?family=Charmonman:wght@400;700&family=Srisakdi&family=Mali:wght@400;600&family=Chonburi&display=swap';
function useLazyFonts(url) {
  useEffect(() => {
    if (document.querySelector(`link[href="${url}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    document.head.appendChild(link);
  }, [url]);
}
import { useQuestionFocus } from '@/lib/useQuestionFocus.js';
import { FONT_GAME_WORDS, FONT_GAME_FONTS, FONT_GAME_INTRO, ROUND_SIZE } from '../data/fontGame.js';
import { Button } from '@/components/ui/button';
import { useRomaji } from '../context/RomajiContext.jsx';
import ExitButton from '@/components/ExitButton';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import AnswerFeedback from '@/components/AnswerFeedback.jsx';
import ChoiceButton from '@/components/ChoiceButton.jsx';
import { shuffle } from '@/lib/random.js';
import { logStudy } from '@/lib/activity.js';

function buildRound() {
  const pool = shuffle([...FONT_GAME_WORDS]);
  return pool.slice(0, ROUND_SIZE).map(word => {
    const font = FONT_GAME_FONTS[Math.floor(Math.random() * FONT_GAME_FONTS.length)];
    // Build 3 wrong answers from the rest of the pool
    const others = shuffle(FONT_GAME_WORDS.filter(w => w.thai !== word.thai));
    const choices = shuffle([word, ...others.slice(0, 3)]);
    return { word, font, choices };
  });
}

// ── Intro screen ──────────────────────────────────────────────────
function IntroScreen({ onStart, showPage }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Font <em className="text-primary-ink not-italic font-medium">Recognition</em>
      </h1>
      <div className="h-px bg-border my-4" />
      <p className="text-sm text-muted-foreground leading-relaxed mb-6">{FONT_GAME_INTRO}</p>

      {/* Font preview strip */}
      <div className="rounded-lg border border-border bg-card p-4 mb-8">
        <div className="text-xs font-semibold text-muted-foreground mb-3">
          The same word in {FONT_GAME_FONTS.length} typefaces
        </div>
        <div className="grid grid-cols-5 gap-2">
          {FONT_GAME_FONTS.map(f => (
            <div key={f.family} className="flex flex-col items-center gap-1">
              <span
                className="text-2xl text-foreground leading-none"
                style={{ fontFamily: `'${f.family}', serif` }}
              >
                น้ำ
              </span>
              <span className="text-xs text-muted-foreground text-center leading-tight">{f.label}</span>
            </div>
          ))}
        </div>
      </div>

      {showPage && (
        <p className="text-xs text-muted-foreground mb-6">
          New to reading Thai script?{' '}
          <button
            className="underline underline-offset-4 py-1 hover:text-foreground transition-colors cursor-pointer bg-transparent border-none"
            onClick={() => showPage('pronunciation')}
          >
            Review the Pronunciation guide
          </button>.
        </p>
      )}

      <Button onClick={onStart}>Start — {ROUND_SIZE} questions →</Button>
    </div>
  );
}

// ── Results screen ────────────────────────────────────────────────
function ResultsScreen({ score, total, onPlayAgain }) {
  const pct = Math.round((score / total) * 100);
  const msg = pct === 100 ? 'Perfect! Your eye is sharp.' :
              pct >= 80  ? 'Great job — fonts barely slow you down.' :
              pct >= 60  ? 'Good start — a few fonts still trip you up.' :
                           'Keep practicing — it gets easier fast.';
  return (
    <div className="max-w-xl mx-auto px-4 py-8 text-center">
      <div className="text-5xl mb-4">{pct === 100 ? '🏆' : pct >= 80 ? '🎉' : pct >= 60 ? '👍' : '📖'}</div>
      <h2 className="text-2xl font-serif font-normal mb-1">{score} / {total}</h2>
      <p className="text-muted-foreground text-sm mb-6">{msg}</p>
      <Button onClick={onPlayAgain}>Play again</Button>
    </div>
  );
}

// ── Game screen ───────────────────────────────────────────────────
function GameScreen({ questions, onFinish, onExit }) {
  const { showRomaji } = useRomaji();
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState(null); // null | index
  const [score, setScore] = useState(0);

  const nextRef = useRef(null);
  useQuestionFocus(nextRef, picked !== null, current);

  const q = questions[current];
  const isCorrect = picked !== null && q.choices[picked].thai === q.word.thai;

  const handlePick = (i) => {
    if (picked !== null) return;
    setPicked(i);
    if (q.choices[i].thai === q.word.thai) setScore(s => s + 1);
  };

  const handleNext = () => {
    if (current + 1 >= questions.length) {
      onFinish(score);
    } else {
      setCurrent(c => c + 1);
      setPicked(null);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      {/* Top bar */}
      <div className="flex items-center justify-between mb-6">
        <div className="text-xs text-muted-foreground">{current + 1} / {questions.length}</div>
        <div className="flex-1 mx-4 h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-300"
            style={{ width: `${((current + (picked !== null ? 1 : 0)) / questions.length) * 100}%` }}
          />
        </div>
        <ExitButton onClick={onExit} />
      </div>

      {/* Font label */}
      <div className="text-center mb-2">
        <span className="text-xs font-semibold text-muted-foreground">
          Font: {q.font.label} — {q.font.style}
        </span>
      </div>

      {/* The word */}
      <div role="group" aria-label="Question" data-question tabIndex={-1} className="flex justify-center mb-8">
        <div className="text-[5rem] leading-none text-foreground select-none py-4">
          <span style={{ fontFamily: `'${q.font.family}', serif` }}>
            {q.word.thai}
          </span>
        </div>
      </div>

      {/* Choices */}
      <div className="grid grid-cols-2 gap-3">
        {q.choices.map((choice, i) => (
          <ChoiceButton
            key={choice.thai}
            state={picked === null ? 'idle' : choice.thai === q.word.thai ? 'correct' : picked === i ? 'wrong' : 'other'}
            picked={picked === i}
            onClick={() => handlePick(i)}
          >
            {choice.en}
          </ChoiceButton>
        ))}
      </div>

      {picked !== null && (
        <AnswerFeedback kind={isCorrect ? 'correct' : 'wrong'}>
          <p>
            In a standard typeface this is{' '}
            <span lang="th" className="text-xl font-thai-display">{q.word.thai}</span>
            {showRomaji && ` (${q.word.rom})`}, “{q.word.en}”.
          </p>
          {!isCorrect && (
            <p>You chose “{q.choices[picked].en}”, which is <span lang="th" className="text-xl font-thai-display">{q.choices[picked].thai}</span>.</p>
          )}
        </AnswerFeedback>
      )}

      {picked !== null && (
        <Button ref={nextRef} size="lg" className="w-full" onClick={handleNext}>
          {current + 1 >= questions.length ? 'See results' : 'Next word'}
        </Button>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────
export default function FontGamePage({ showPage }) {
  useLazyFonts(GAME_FONTS_URL);
  const [screen, setScreen] = useState('intro'); // intro | game | results
  useScrollTopOnChange(screen);
  const [score, setScore]   = useState(0);
  const [questions, setQuestions] = useState([]);

  const handleStart    = () => { setQuestions(buildRound()); setScreen('game'); };
  const handleFinish   = (s) => { setScore(s); logStudy(questions.length); setScreen('results'); };
  const handleExit     = () => setScreen('intro');

  if (screen === 'game')    return <GameScreen questions={questions} onFinish={handleFinish} onExit={handleExit} />;
  if (screen === 'results') return <ResultsScreen score={score} total={questions.length} onPlayAgain={handleStart} />;
  return <IntroScreen onStart={handleStart} showPage={showPage} />;
}
