import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { track } from '@/lib/analytics.js';
import { search, SUGGESTIONS } from '@/lib/search.js';
import { SECTIONS } from '../data/studyHubs.js';
import { useRomaji } from '../context/RomajiContext.jsx';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

// Mounted only while open (see App).
export default function SearchOverlay({ onClose, showPage }) {
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const sections = useMemo(() => search(deferred), [deferred]);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const { showRomaji } = useRomaji();
  const q = deferred.trim();
  const shown = sections.reduce((n, s) => n + s.results.length, 0);

  const go = (page, opts) => {
    track('search_select', { search_term: query, destination: page });
    onClose();
    showPage(page, opts);
  };

  // One event per settled empty search, to learn what is missing
  useEffect(() => {
    if (!q || shown) return;
    const t = setTimeout(() => track('search_no_results', { search_term: q }), 1200);
    return () => clearTimeout(t);
  }, [q, shown]);

  // Arrow keys walk through the results; Tab works as usual
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...(listRef.current?.querySelectorAll('button') ?? [])];
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    if (i < 0) inputRef.current.focus();
    else items[Math.min(i, items.length - 1)].focus();
  };
  const submit = (e) => {
    e.preventDefault();
    const first = search(query)[0]?.results[0];
    if (first) go(first.page, first.opts);
  };

  const row = 'w-full text-left px-4 py-2.5 hover:bg-accent focus-visible:bg-accent cursor-pointer -outline-offset-4';

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent
        onKeyDown={onKeyDown}
        onOpenAutoFocus={e => { e.preventDefault(); inputRef.current?.focus(); }}
        className="top-4 sm:top-16 translate-y-0 p-0 gap-0 sm:max-w-[640px] overflow-hidden grid-rows-[auto_1fr] max-h-[calc(100dvh-2rem)] sm:max-h-[80dvh]"
      >
        <DialogTitle className="sr-only">Search Thai Study</DialogTitle>
        <DialogDescription className="sr-only">Results appear as you type. Use the arrow keys to move through them.</DialogDescription>
        <form onSubmit={submit} className="flex items-center gap-3 pl-4 pr-12 border-b border-border">
          <Search className="size-5 text-muted-foreground shrink-0" aria-hidden />
          <input
            ref={inputRef} type="search" value={query} onChange={e => setQuery(e.target.value)}
            aria-label="Search words, grammar, passages, culture and pages"
            placeholder="Search in Thai or English"
            className="flex-1 min-w-0 h-14 bg-transparent text-base -outline-offset-4"
          />
        </form>
        <div ref={listRef} className="overflow-y-auto overscroll-contain">
          <p className="sr-only" role="status">{q ? `${shown} result${shown === 1 ? '' : 's'}` : ''}</p>
          {(!q || !shown) && (
            <div className="p-5">
              {q ? (
                <>
                  <p className="text-base mb-1">Nothing matches “{q}”.</p>
                  <p className="text-sm text-muted-foreground mb-5">Try a shorter word, the Thai spelling, or the English meaning. Romanization follows this site’s own spelling.</p>
                </>
              ) : <p className="text-base text-muted-foreground mb-5">Finds words, grammar patterns, passages, festivals, food, idioms and pages.</p>}
              <h2 className="text-sm font-semibold mb-2">Try</h2>
              <div className="flex flex-wrap gap-2 mb-5">
                {SUGGESTIONS.map(s => <button key={s} type="button" className="chip" onClick={() => { setQuery(s); inputRef.current?.focus(); }}>{s}</button>)}
              </div>
              <h2 className="text-sm font-semibold mb-2">Or browse</h2>
              <div className="flex flex-wrap gap-2">
                {Object.values(SECTIONS).map(s => <Button key={s.id} variant="outline" className="min-h-10" onClick={() => go(s.id)}>{s.label}</Button>)}
              </div>
            </div>
          )}
          {q && sections.map(s => (
            <section key={s.id} aria-label={s.label} className="border-b border-border last:border-b-0 pb-2">
              <h2 className="px-4 pt-3 pb-1 text-sm font-semibold text-muted-foreground">
                {s.label}{s.total > s.results.length && ` · ${s.results.length} of ${s.total}`}
              </h2>
              <ul>
                {s.results.map((r, i) => (
                  <li key={i}>
                    <button type="button" className={row} onClick={() => go(r.page, r.opts)}>
                      <span className="flex items-baseline gap-3">
                        <span className="flex-1 min-w-0 text-base">
                          {r.th && <span lang="th" className="mr-2">{r.th}</span>}{r.title}
                        </span>
                        <span className="text-sm text-muted-foreground shrink-0 first-letter:uppercase">{r.kind}</span>
                      </span>
                      {r.sub && (!r.romanized || showRomaji) && <span className="block text-sm text-muted-foreground truncate">{r.sub}</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {s.all && s.total > s.results.length && (
                <button type="button" className={`${row} text-sm underline underline-offset-4`} onClick={() => go(s.all.page, s.all.opts)}>
                  Show all {s.total} in {s.label.toLowerCase()}
                </button>
              )}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
