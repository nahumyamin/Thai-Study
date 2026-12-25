import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { useAuth } from '../context/AuthContext.jsx';
import { COUNTS, fmt } from '@/lib/contentCounts.js';

function KofiHeart() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 21.593c-5.63-5.539-11-10.297-11-14.402 0-3.791 3.068-5.191 5.281-5.191 1.312 0 4.151.501 5.719 4.457 1.59-3.968 4.464-4.447 5.726-4.447 2.54 0 5.274 1.621 5.274 5.181 0 4.069-5.136 8.625-11 14.402z" />
    </svg>
  );
}

const FEATURES = [
  { stat: fmt(COUNTS.words),    label: 'words',             sub: `in ${COUNTS.topics} topics`, page: 'cards' },
  { stat: fmt(COUNTS.grammar),  label: 'grammar patterns',  sub: `in ${COUNTS.grammarCategories} categories`, page: 'grammar' },
  { stat: fmt(COUNTS.passages), label: 'reading passages',  sub: 'at three levels', page: 'passages' },
];

const ACCESS = [
  { what: 'All words, grammar, passages, culture pages and games', guest: 'Yes', account: 'Yes' },
  { what: 'My List, custom lists, mistake notebook, unfinished rounds', guest: 'This browser only', account: 'This browser only' },
  { what: 'Word mastery, scores, streak and XP', guest: 'Not saved', account: 'Saved to your account' },
  { what: 'Spaced Review', guest: 'Needs an account', account: 'Yes' },
  { what: 'Daily sentences', guest: 'Draft, this browser only', account: 'Saved to your account' },
];

export default function AboutPage({ showPage }) {
  const { user } = useAuth();
  return (
    <div className="max-w-2xl mx-auto px-5 py-12">

      {/* Header — title + subtle Ko-fi nudge inline with subtitle */}
      <h1 className="text-4xl font-serif font-normal mb-2">
        Thai <em className="text-primary-ink not-italic font-medium">Study</em>
      </h1>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4 mb-6">
        <p className="text-base text-muted-foreground">
          A free Thai learning tool, built in the browser, open to everyone.
        </p>
        <a
          href="https://ko-fi.com/thaistudy"
          target="_blank"
          rel="noopener noreferrer"
          className="self-start shrink-0 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 py-1 transition-colors whitespace-nowrap"
        >
          <KofiHeart />
          Support on Ko-fi ↗
        </a>
      </div>

      <Separator className="mb-8" />

      {/* Origin */}
      <p className="text-base text-foreground leading-relaxed mb-8">
        Thai Study started as a tool I built for my own studying and grew into something I figured others might find useful too. It's free, runs entirely in your browser, and covers a lot of ground.
      </p>

      {/* Feature stats — clickable, link to each section */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        {FEATURES.map(f => (
          <button
            key={f.page}
            onClick={() => showPage(f.page)}
            className="rounded-lg border border-border bg-card px-4 py-4 text-center hover:border-primary/40 hover:bg-muted/40 transition-all cursor-pointer"
          >
            <div className="text-2xl font-serif font-normal text-foreground mb-0.5">{f.stat}</div>
            <div className="text-sm font-medium text-foreground leading-tight">{f.label}</div>
            <div className="text-sm text-muted-foreground mt-0.5">{f.sub}</div>
          </button>
        ))}
      </div>

      {/* What's here */}
      <p className="text-base text-muted-foreground leading-relaxed mb-3">
        There are flashcards, grammar patterns, reading passages, tones, classifiers, idioms, festivals, and a few games to make the drilling less of a slog. Progress tracking, spaced review and daily challenges are there if you want them.
      </p>

      <h2 className="text-xl font-serif font-normal mt-8 mb-2">With and without an account</h2>
      <p className="text-base text-muted-foreground leading-relaxed mb-4">
        Everything on the site is free, and all of the study material is open to guests. An account is needed for
        features that have to remember you: Spaced Review and saved progress.
      </p>
      <div className="overflow-x-auto mb-4">
        <table className="w-full text-left text-base border-collapse">
          <thead>
            <tr className="border-b-2 border-foreground">
              <th scope="col" className="py-2 pr-3 font-semibold"><span className="sr-only">Feature</span></th>
              <th scope="col" className="py-2 pr-3 font-semibold">Guest</th>
              <th scope="col" className="py-2 font-semibold">Free account</th>
            </tr>
          </thead>
          <tbody>
            {ACCESS.map(r => (
              <tr key={r.what} className="border-b border-border align-top">
                <th scope="row" className="py-2.5 pr-3 font-normal">{r.what}</th>
                <td className="py-2.5 pr-3">{r.guest}</td>
                <td className="py-2.5">{r.account}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        “This browser only” means clearing your browser data, or switching device, removes it.
      </p>
      {user === null && <Button size="lg" className="mb-8" onClick={() => showPage('signup')}>Create a free account</Button>}

      <Separator className="mb-8" />

      {/* Support section */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-6">
        <div className="flex-1">
          <h2 className="text-lg font-serif font-normal mb-2">Support the site</h2>
          <p className="text-sm text-muted-foreground leading-relaxed mb-1">
            If it's earned a spot in your daily routine and you feel like chipping in, Ko-fi support goes straight back into building more — extra vocabulary, longer passages, whatever makes the app better.
          </p>
          <p className="text-sm text-muted-foreground">
            Entirely optional, always appreciated.{' '}
            <span className="font-thai-display text-foreground">ขอบคุณครับ</span>
          </p>
        </div>

        <a
          href="https://ko-fi.com/thaistudy"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center gap-2.5 px-6 py-3 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-900 font-semibold text-sm transition-colors shadow-sm hover:shadow-md self-start sm:self-center"
        >
          <KofiHeart />
          Support on Ko-fi
        </a>
      </div>

    </div>
  );
}
