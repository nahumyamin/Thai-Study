import { useId, useMemo, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { allVocab } from '../data/vocab.js';
import { TOPIC_GROUPS, topicTh } from '../data/topicLabels.js';
import { useCustomLists } from '@/lib/customLists.js';
import { summarise } from '@/lib/wordSelection.js';
import { cn } from '@/lib/utils';

/**
 * Searchable, collapsible topic selector used by every vocabulary activity.
 * `selection` is an array of keys (see lib/wordSelection.js); [] means all.
 */
export default function TopicPicker({ selection, onChange, starred, source = allVocab, wordCount, unit = 'words', defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');
  const { lists } = useCustomLists();
  const panelId = useId();

  const counts = useMemo(() => {
    const c = {};
    source.forEach(w => { c[w.topic] = (c[w.topic] ?? 0) + 1; });
    return c;
  }, [source]);

  const inSource = useMemo(() => new Set(source.map(w => w.thai)), [source]);

  const toggle = (key) =>
    onChange(selection.includes(key) ? selection.filter(k => k !== key) : [...selection, key]);

  const q = query.trim().toLowerCase();
  const groups = [
    {
      id: 'mine', label: 'Your lists',
      items: [
        { key: 'starred', en: '★ My List', th: '', n: [...(starred ?? [])].filter(w => inSource.has(w)).length },
        ...lists.map(l => ({ key: `list:${l.id}`, en: l.name, th: '', n: l.words.filter(w => inSource.has(w)).length })),
      ],
    },
    ...TOPIC_GROUPS.map(g => ({
      id: g.id, label: g.label,
      items: Object.entries(g.topics).map(([key, en]) => ({ key, en, th: topicTh(key), n: counts[key] ?? 0 })),
    })),
  ]
    .map(g => ({ ...g, items: g.items.filter(i => !q || i.en.toLowerCase().includes(q) || i.th.includes(q) || g.label.toLowerCase().includes(q)) }))
    .filter(g => g.items.length);

  return (
    <div className="rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left rounded-lg hover:bg-accent transition-colors cursor-pointer"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">Topics</span>
          <span className="block text-sm text-muted-foreground" aria-live="polite">
            {summarise(selection, lists)}{wordCount !== undefined && ` · ${wordCount.toLocaleString('en-US')} ${unit}`}
          </span>
        </span>
        <span className="text-sm text-muted-foreground">{open ? 'Close' : 'Change'}</span>
        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div id={panelId} className="border-t border-border p-4">
          <div className="flex flex-wrap gap-2 mb-4">
            <label className="relative flex-1 min-w-[12rem]">
              <span className="sr-only">Search topics</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search topics in English or Thai"
                className="w-full h-10 rounded-md border border-input bg-background pl-9 pr-3 text-sm"
              />
            </label>
            <button type="button" className="chip" aria-pressed={selection.length === 0} onClick={() => onChange([])}>
              {selection.length === 0 && <Check className="size-3.5" aria-hidden />}All topics
            </button>
          </div>
          {groups.length === 0 && (
            <p className="text-sm text-muted-foreground">No topic matches “{query}”. Try an English word such as “food” or “money”.</p>
          )}
          <div className="space-y-4 max-h-[24rem] overflow-y-auto p-1.5 -m-1.5">
            {groups.map(g => (
              <div key={g.id} role="group" aria-label={g.label}>
                <p className="text-xs font-semibold text-muted-foreground mb-2">{g.label}</p>
                <div className="flex flex-wrap gap-2">
                  {g.items.map(i => {
                    const active = selection.includes(i.key);
                    return (
                      <button key={i.key} type="button" className="chip" aria-pressed={active} disabled={i.n === 0 && !active} onClick={() => toggle(i.key)}>
                        {active && <Check className="size-3.5" aria-hidden />}
                        <span>{i.en}</span>
                        {i.th && <span lang="th" className="opacity-80">{i.th}</span>}
                        <span className="tabular-nums text-xs opacity-80">{i.n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
