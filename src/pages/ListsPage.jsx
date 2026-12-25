import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { allVocab } from '../data/vocab.js';
import { Button } from '@/components/ui/button';
import SpeakButton from '@/components/SpeakButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { StorageNote } from '@/components/SaveNotices.jsx';
import { useCustomLists } from '@/lib/customLists.js';
import { presetSelection } from '@/lib/wordSelection.js';

const byThai = new Map(allVocab.map(w => [w.thai, w]));
const PAGES = [['cards', 'Flashcards'], ['quiz', 'Quiz'], ['cloze', 'Fill the Blank']];

function WordRows({ words, onRemove }) {
  if (!words.length) return <p className="text-base text-muted-foreground py-3">No words yet. Search below, or use “Add to a list” on a flashcard or a passage word.</p>;
  return (
    <ul>
      {words.map(t => {
        const w = byThai.get(t);
        return (
          <li key={t} className="flex items-center gap-3 border-b border-border py-2">
            <SpeakButton text={t} size="sm" />
            <span className="flex-1 min-w-0 flex flex-wrap items-baseline gap-x-3">
              <span lang="th" className="text-lg">{t}</span>
              <span className="text-sm text-muted-foreground">{w?.en ?? 'Not in the flashcard set, so exercises skip it'}</span>
            </span>
            <Button variant="ghost" size="icon" className="size-10" aria-label={`Remove ${t}`} onClick={() => onRemove(t)}><Trash2 aria-hidden /></Button>
          </li>
        );
      })}
    </ul>
  );
}

function Practise({ id, words, showPage }) {
  const { user } = useAuth();
  const usable = words.filter(w => byThai.has(w)).length;
  const go = (page) => { presetSelection(page, [id]); showPage(page); };
  return (
    <div className="flex flex-wrap gap-2 my-3">
      {PAGES.map(([page, name]) => <Button key={page} variant="outline" className="min-h-10" disabled={!usable} onClick={() => go(page)}>{name}</Button>)}
      {user && <Button variant="outline" className="min-h-10" disabled={!usable} onClick={() => showPage('review', { list: id })}>Spaced Review</Button>}
    </div>
  );
}

function CustomList({ list, api, showPage, startOpen }) {
  const [query, setQuery] = useState('');
  const [name, setName] = useState(null); // null = not renaming
  const [confirm, setConfirm] = useState(false);
  const [open, setOpen] = useState(startOpen);
  const q = query.trim().toLowerCase();
  const matches = useMemo(() => !q ? [] : allVocab
    .filter(w => w.thai.includes(q) || w.en.toLowerCase().includes(q) || w.rom.toLowerCase().includes(q))
    .slice(0, 8), [q]);

  return (
    <details open={open} onToggle={e => setOpen(e.currentTarget.open)} className="border-b border-border py-3">
      <summary className="cursor-pointer text-lg font-serif">{list.name} <span className="font-sans text-sm text-muted-foreground">({list.words.length} words)</span></summary>
      <Practise id={`list:${list.id}`} words={list.words} showPage={showPage} />
      <WordRows words={list.words} onRemove={t => api.toggleWord(list.id, t)} />
      <label className="block mt-4 text-sm font-semibold">
        Add words
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Thai, romanization or English"
          className="mt-1 w-full h-11 rounded-md border border-input bg-card px-3 text-base font-normal" />
      </label>
      {q && (
        <ul aria-label="Matching words">
          {matches.map(w => {
            const on = list.words.includes(w.thai);
            return (
              <li key={w.id} className="flex items-center gap-3 border-b border-border py-2">
                <span className="flex-1"><span lang="th" className="text-lg">{w.thai}</span> <span className="text-sm text-muted-foreground">{w.en}</span></span>
                <Button variant="outline" size="sm" aria-pressed={on} onClick={() => api.toggleWord(list.id, w.thai)}>{on ? '✓ Added' : 'Add'}<span className="sr-only"> {w.thai}</span></Button>
              </li>
            );
          })}
          {!matches.length && <li className="py-3 text-base text-muted-foreground">No words match “{query}”.</li>}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2 mt-4">
        {name !== null ? (
          <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); api.renameList(list.id, name); setName(null); }}>
            <input aria-label="List name" autoFocus maxLength={40} value={name} onChange={e => setName(e.target.value)} className="h-10 rounded-md border border-input bg-card px-3 text-base" />
            <Button type="submit" className="min-h-10">Save name</Button>
          </form>
        ) : <Button variant="ghost" onClick={() => setName(list.name)}>Rename</Button>}
        {confirm ? (
          <>
            <span className="text-base">Delete “{list.name}”?</span>
            <Button variant="outline" onClick={() => api.deleteList(list.id)}>Delete list</Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Keep it</Button>
          </>
        ) : <Button variant="ghost" onClick={() => setConfirm(true)}>Delete…</Button>}
      </div>
    </details>
  );
}

export default function ListsPage({ starred, toggleStar, showPage }) {
  const api = useCustomLists();
  const [name, setName] = useState('');
  const [newest, setNewest] = useState(null); // opens ready for adding words
  const mine = [...starred];

  return (
    <div className="max-w-[760px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-2">
        My <em className="text-primary-ink not-italic font-medium">Lists</em>
      </h1>
      <StorageNote />
      <p className="text-base text-muted-foreground mb-6 max-w-[62ch]">
        Group words your own way, then practise just those. Lists are kept in this browser only, also when you’re signed in.
      </p>
      <form className="flex flex-wrap items-end gap-2 mb-8" onSubmit={e => { e.preventDefault(); if (name.trim()) { setNewest(api.createList(name)); setName(''); } }}>
        <label className="flex-1 min-w-[12rem] text-sm font-semibold">
          New list name
          <input value={name} maxLength={40} onChange={e => setName(e.target.value)} placeholder="For example, Trip to Chiang Mai"
            className="mt-1 w-full h-11 rounded-md border border-input bg-card px-3 text-base font-normal" />
        </label>
        <Button type="submit" className="min-h-11" disabled={!name.trim()}>Create list</Button>
      </form>
      <div className="border-t border-border">
        <details className="border-b border-border py-3">
          <summary className="cursor-pointer text-lg font-serif">★ My List <span className="font-sans text-sm text-muted-foreground">({mine.length} starred words)</span></summary>
          <Practise id="starred" words={mine} showPage={showPage} />
          <WordRows words={mine} onRemove={toggleStar} />
        </details>
        {api.lists.map(l => <CustomList key={l.id} list={l} api={api} showPage={showPage} startOpen={l.id === newest} />)}
      </div>
    </div>
  );
}
