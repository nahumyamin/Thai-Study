// Named word lists, kept in this browser. Words are stored by their Thai text,
// the same key the starred list ("My List") already uses.
import { useStored } from './storage.js';

const KEY = 'thai-study-lists';

export function useCustomLists() {
  const [lists, setLists] = useStored(KEY, []);
  return {
    lists,
    createList: (name, words = []) => {
      const id = `l${Date.now().toString(36)}`;
      setLists(ls => [...ls, { id, name: name.trim(), words: [...new Set(words)] }]);
      return id;
    },
    renameList: (id, name) => setLists(ls => ls.map(l => l.id === id ? { ...l, name: name.trim() || l.name } : l)),
    deleteList: (id) => setLists(ls => ls.filter(l => l.id !== id)),
    toggleWord: (id, thai) => setLists(ls => ls.map(l => l.id !== id ? l : {
      ...l,
      words: l.words.includes(thai) ? l.words.filter(w => w !== thai) : [...l.words, thai],
    })),
  };
}
