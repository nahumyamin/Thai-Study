import { useState } from 'react';
import { ListPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useCustomLists } from '@/lib/customLists.js';
import { cn } from '@/lib/utils';

// Adds a word to one or more named lists, creating a list on the spot if needed.
export default function AddToList({ word, onDark, withLabel }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const { lists, createList, toggleWord } = useCustomLists();

  const create = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    createList(name, [word]);
    setName('');
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        aria-label={`Add ${word} to a list`}
        title="Add to a list"
        className={cn(
          'inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-full cursor-pointer transition-colors text-sm',
          withLabel && 'px-3 underline underline-offset-4',
          onDark ? 'text-zinc-100 hover:bg-white/10' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
        )}
      >
        <ListPlus className="size-5" aria-hidden />{withLabel && 'Add to a list'}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm" onKeyDown={e => e.stopPropagation()}>
          <DialogTitle>Add <span lang="th">{word}</span> to a list</DialogTitle>
          <DialogDescription>Lists are kept in this browser. Practise them in Quiz, Fill the Blank or Flashcards.</DialogDescription>
          {lists.length > 0 && (
            <ul className="space-y-1 max-h-60 overflow-y-auto">
              {lists.map(l => (
                <li key={l.id}>
                  <label className="flex items-center gap-3 py-2 text-base cursor-pointer">
                    <input type="checkbox" className="size-5 accent-zinc-900 dark:accent-amber-400" checked={l.words.includes(word)} onChange={() => toggleWord(l.id, word)} />
                    <span className="flex-1">{l.name}</span>
                    <span className="text-sm text-muted-foreground">{l.words.length} words</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={create} className="flex gap-2 items-end">
            <label className="flex-1 text-sm">
              <span className="block mb-1">New list name</span>
              <input value={name} onChange={e => setName(e.target.value)} maxLength={40} className="w-full h-10 rounded-md border border-input bg-background px-3 text-base" />
            </label>
            <Button type="submit" className="min-h-10" disabled={!name.trim()}>Create</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
