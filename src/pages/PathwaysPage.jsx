import { useState } from 'react';
import { Check } from 'lucide-react';
import { PASSAGES } from '../data/passages.js';
import { PASSAGE_TRANSLATIONS } from '../data/passageTranslations.js';
import { CHECK_TEXTS, GOALS, LEVELS, PATHS } from '../data/pathways.js';
import { Button } from '@/components/ui/button';
import OptionGroup from '@/components/OptionGroup.jsx';
import { useStored } from '@/lib/storage.js';

const levelName = (v) => LEVELS.find(l => l.value === v)?.label;

// A reading self-check, not a test: the learner judges their own understanding,
// then sees the translation. Stops at the first text that is too hard.
function SelfCheck({ onResult, onCancel }) {
  const [step, setStep] = useState(-1); // -1 = script question
  const [answer, setAnswer] = useState(null); // 'most' | 'some' | 'little'

  if (step === -1) {
    return (
      <div className="rounded-lg border-2 border-primary p-5 mb-8">
        <h2 className="text-xl font-serif mb-3">Can you read this word aloud?</h2>
        <p lang="th" className="text-5xl font-thai-display my-5">โรงเรียน</p>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={() => setStep(0)}>Yes, even slowly</Button>
          <Button size="lg" variant="outline" onClick={() => onResult('new')}>Not yet</Button>
          <Button size="lg" variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    );
  }

  const { level, title } = CHECK_TEXTS[step];
  const passage = PASSAGES.find(p => p.title === title);
  const text = passage.text.split('\n').filter(Boolean)[0];
  const translation = PASSAGE_TRANSLATIONS[title]?.[0];
  const next = () => {
    // Understood most of it: try the next text, or finish at the top level
    if (answer === 'most' && step + 1 < CHECK_TEXTS.length) { setStep(step + 1); setAnswer(null); return; }
    onResult(answer === 'little' && step > 0 ? CHECK_TEXTS[step - 1].level : level);
  };

  return (
    <div className="rounded-lg border-2 border-primary p-5 mb-8">
      <p className="text-sm text-muted-foreground mb-1">Text {step + 1} of up to {CHECK_TEXTS.length}</p>
      <h2 className="text-xl font-serif mb-3">How much of this do you understand?</h2>
      <p lang="th" className="text-lg mb-5 max-w-[60ch]">{text}</p>
      <OptionGroup label="I understand" value={answer} onChange={setAnswer} options={[
        { value: 'most', label: 'Most of it' }, { value: 'some', label: 'The main idea' }, { value: 'little', label: 'Very little' },
      ]} />
      {answer && (
        <div className="mt-5" role="status">
          <p className="text-sm font-semibold mb-1">Translation, to check yourself</p>
          <p className="text-base text-muted-foreground mb-4 max-w-[65ch]">{translation}</p>
          <p className="text-sm mb-4">Change your answer above if you understood more or less than you thought.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2 mt-5">
        <Button size="lg" disabled={!answer} onClick={next}>Continue</Button>
        <Button size="lg" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

export default function PathwaysPage({ showPage }) {
  const [goal, setGoal] = useStored('thai-study-path-goal', 'read');
  const [level, setLevel] = useStored('thai-study-path-level', null);
  const [done, setDone] = useStored('thai-study-path-done', []);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);

  const steps = level ? PATHS[goal][level] : [];
  const key = (st) => `${goal}/${level}/${st.id}`;
  const nextStep = steps.find(st => !done.includes(key(st)));
  const toggle = (st) => setDone(d => d.includes(key(st)) ? d.filter(k => k !== key(st)) : [...d, key(st)]);

  return (
    <div className="max-w-[800px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-2">
        Learning <em className="text-primary-ink not-italic font-medium">Paths</em>
      </h1>
      <p className="text-base text-muted-foreground mb-8 max-w-[62ch]">
        A suggested order, not a course. Skip steps, change path, or browse everything from the Study menu.
      </p>

      {checking ? (
        <SelfCheck onCancel={() => setChecking(false)} onResult={(l) => { setLevel(l); setResult(l); setChecking(false); }} />
      ) : (
        <div className="space-y-6 mb-10">
          <OptionGroup label="What do you want to do?" value={goal} onChange={setGoal} options={GOALS} />
          <OptionGroup label="Where are you now?" value={level} onChange={(l) => { setLevel(l); setResult(null); }} options={LEVELS}
            hint={LEVELS.find(l => l.value === level)?.hint} />
          {result && <p role="status" className="text-base">Suggested starting point: <strong>{levelName(result)}</strong>. Pick another level if it feels wrong.</p>}
          <Button variant={level ? 'outline' : 'default'} size="lg" onClick={() => setChecking(true)}>
            Not sure? Take a 2-minute self-check
          </Button>
        </div>
      )}

      {!checking && steps.length > 0 && (
        <section>
          <h2 className="text-xl font-serif mb-1">Your path</h2>
          <p className="text-sm text-muted-foreground mb-3">
            {steps.filter(st => done.includes(key(st))).length} of {steps.length} steps marked done. Kept in this browser.
          </p>
          <ol className="border-t border-border">
            {steps.map((st, i) => {
              const isDone = done.includes(key(st));
              const isNext = st === nextStep;
              return (
                <li key={st.id} aria-current={isNext ? 'step' : undefined} className="border-b border-border py-4 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <span className="font-serif text-2xl text-primary-ink w-7 shrink-0" aria-hidden>{isDone ? <Check className="size-6" /> : i + 1}</span>
                  <div className="flex-1 min-w-[14rem]">
                    <h3 className="text-base font-semibold">{st.title}{isDone && <span className="font-normal text-muted-foreground"> (done)</span>}</h3>
                    <p className="text-sm text-muted-foreground">{st.why}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant={isNext ? 'default' : 'outline'} className="min-h-11" onClick={() => showPage(st.page, st.opts)}>
                      {isNext ? 'Start' : 'Open'}<span className="sr-only">: {st.title}</span>
                    </Button>
                    <Button variant="ghost" className="min-h-11" aria-pressed={isDone} onClick={() => toggle(st)}>
                      {isDone ? 'Undo' : 'Mark done'}<span className="sr-only">: {st.title}</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
          {!nextStep && <p className="text-base mt-4">You’ve been through this path. Try the next level, or another goal.</p>}
        </section>
      )}
    </div>
  );
}
