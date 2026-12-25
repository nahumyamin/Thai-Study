import { StorageNote } from '@/components/SaveNotices.jsx';
import { useRef, useState } from 'react';
import { useQuestionFocus } from '@/lib/useQuestionFocus.js';
import { MISTAKE_PAGE_NAMES, useMistakes } from '@/lib/mistakes.js';
import { shuffle } from '@/lib/random.js';
import { logStudy } from '@/lib/activity.js';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import { allVocab } from '../data/vocab.js';
import { Button } from '@/components/ui/button';
import AnswerFeedback from '@/components/AnswerFeedback.jsx';
import ChoiceButton from '@/components/ChoiceButton.jsx';
import ExitButton from '@/components/ExitButton';
import WordOrder, { OrderComparison } from '@/components/WordOrder.jsx';

const sameWords = (a, b) => a.join('|') === b.join('|');

// Options for a retry. Typed and older entries have none, so draw some.
function optionsFor(m) {
  if (m.choices?.length > 1) return shuffle(m.choices);
  const others = shuffle(allVocab.filter(w => w.thai !== m.answer && w.en !== m.prompt)).slice(0, 3).map(w => w.thai);
  return shuffle([m.answer, ...others]);
}

function Retry({ queue, onExit, onCleared }) {
  const [items] = useState(() => shuffle(queue).map(m => (
    m.kind === 'order' ? { ...m, start: shuffle(m.tokens) } : { ...m, options: optionsFor(m) }
  )));
  const [idx, setIdx] = useState(0);
  const [words, setWords] = useState(items[0].start ?? []);
  const [given, setGiven] = useState(null);
  const [fixed, setFixed] = useState(0);
  const nextRef = useRef(null);
  const m = items[idx];
  const ok = given !== null && (m.kind === 'order' ? sameWords(given, m.tokens) : given === m.answer);

  useQuestionFocus(nextRef, given !== null, idx);

  const answer = (value) => {
    if (given !== null) return;
    setGiven(value);
    const right = m.kind === 'order' ? sameWords(value, m.tokens) : value === m.answer;
    if (right) { setFixed(f => f + 1); onCleared(m.id); }
  };
  const next = () => {
    if (idx + 1 >= items.length) { logStudy(items.length); onExit(fixed, items.length); return; }
    setWords(items[idx + 1].start ?? []);
    setIdx(idx + 1);
    setGiven(null);
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <span className="text-sm text-muted-foreground">Question {idx + 1} of {items.length} · {fixed} cleared</span>
        <ExitButton onClick={() => onExit(null)} />
      </div>
      <p className="text-sm text-muted-foreground">{m.pattern}</p>
      <h2 data-question tabIndex={-1} className="text-xl font-serif mb-5">{m.prompt}</h2>
      {m.kind === 'order' ? (
        <>
          <WordOrder words={words} onChange={setWords} disabled={given !== null} />
          {given === null && <Button size="lg" className="mt-4" onClick={() => answer(words)}>Check order</Button>}
        </>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {m.options.map(o => (
            <ChoiceButton key={o} picked={given === o} onClick={() => answer(o)}
              state={given === null ? 'idle' : o === m.answer ? 'correct' : given === o ? 'wrong' : 'other'}>
              <span lang="th" className="text-xl">{o}</span>
            </ChoiceButton>
          ))}
        </div>
      )}
      {given !== null && (
        <>
          <AnswerFeedback kind={ok ? 'correct' : 'wrong'} title={ok ? 'Correct. Cleared from your notebook.' : 'Not yet. It stays in your notebook.'}>
            {!ok && <p>Correct answer: <strong lang="th">{m.answer}</strong></p>}
            {!ok && m.kind === 'order' && <OrderComparison attempt={given} answer={m.tokens} />}
            {m.why && <p>{m.why}</p>}
          </AnswerFeedback>
          <Button ref={nextRef} size="lg" onClick={next}>{idx + 1 >= items.length ? 'Finish' : 'Next question'}</Button>
        </>
      )}
    </div>
  );
}

export default function MistakesPage({ showPage }) {
  const { mistakes, removeMistake, clearMistakes } = useMistakes();
  const [queue, setQueue] = useState(null);
  const [summary, setSummary] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  useScrollTopOnChange(!!queue);

  const groups = Object.entries(Object.groupBy
    ? Object.groupBy(mistakes, m => m.pattern)
    : mistakes.reduce((g, m) => ({ ...g, [m.pattern]: [...(g[m.pattern] ?? []), m] }), {}),
  ).sort((a, b) => b[1].length - a[1].length);
  const start = (items) => { setSummary(null); setQueue(items); };

  return (
    <div className="max-w-[760px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-2">
        Mistake <em className="text-primary-ink not-italic font-medium">Notebook</em>
      </h1>
      <StorageNote />
      {queue ? (
        <Retry queue={queue} onCleared={removeMistake}
          onExit={(fixed, total) => { setQueue(null); setSummary(fixed === null ? null : `${fixed} of ${total} cleared.`); }} />
      ) : (
        <>
          <p className="text-base text-muted-foreground mb-6 max-w-[62ch]">
            Questions you missed, grouped by what they test. Answer one correctly here and it leaves the notebook. Kept in this browser only.
          </p>
          {summary && <p role="status" className="text-lg font-serif mb-4">{summary}</p>}
          {mistakes.length === 0 ? (
            <div className="border-t border-border pt-6">
              <p className="text-base mb-4">Nothing here. Missed questions from Quiz, Fill the Blank, Scramble, Classifier Drop and Mistake Hunter are added automatically.</p>
              <Button size="lg" onClick={() => showPage('quiz')}>Take a quiz</Button>
            </div>
          ) : (
            <>
              <Button size="lg" className="min-h-12 mb-8" onClick={() => start(shuffle(mistakes).slice(0, 10))}>
                {mistakes.length > 10 ? 'Retry 10 mistakes' : `Retry all ${mistakes.length}`}
              </Button>
              {groups.map(([pattern, items]) => (
                <section key={pattern} className="mb-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-foreground pb-2">
                    <h2 className="text-xl font-serif">{pattern} <span className="text-base text-muted-foreground">({items.length})</span></h2>
                    <Button variant="outline" onClick={() => start(items)}>Retry these<span className="sr-only">: {pattern}</span></Button>
                  </div>
                  <ul>
                    {items.map(m => (
                      <li key={m.id} className="border-b border-border">
                        <details className="py-3">
                          <summary className="cursor-pointer text-base">
                            {m.prompt}
                            <span className="text-sm text-muted-foreground"> · missed {m.count === 1 ? 'once' : `${m.count} times`}</span>
                          </summary>
                          <div className="pt-3 pl-4 text-base space-y-1.5">
                            <p>Correct: <strong lang="th">{m.answer}</strong></p>
                            {m.yours && <p>You answered: <span lang="th">{m.yours}</span></p>}
                            {m.why && <p className="text-muted-foreground">{m.why}</p>}
                            <div className="flex flex-wrap gap-2 pt-2">
                              <Button variant="outline" size="sm" onClick={() => showPage(m.page)}>Open {MISTAKE_PAGE_NAMES[m.page] ?? 'activity'}</Button>
                              <Button variant="ghost" size="sm" onClick={() => removeMistake(m.id)}>Remove</Button>
                            </div>
                          </div>
                        </details>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {confirmClear ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base">Remove all {mistakes.length} entries? This can’t be undone.</span>
                  <Button variant="outline" onClick={() => { clearMistakes(); setConfirmClear(false); }}>Remove all</Button>
                  <Button variant="ghost" onClick={() => setConfirmClear(false)}>Keep them</Button>
                </div>
              ) : <Button variant="ghost" onClick={() => setConfirmClear(true)}>Empty the notebook…</Button>}
            </>
          )}
        </>
      )}
    </div>
  );
}
