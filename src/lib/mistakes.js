// ─────────────────────────────────────────────────────────────────
// Mistake notebook — kept in this browser. One entry per question, grouped by
// the pattern it tests. Answering it correctly in the notebook clears it.
// ─────────────────────────────────────────────────────────────────
import { readStore, useStored, writeStore } from './storage.js';

const KEY = 'thai-study-mistakes';
const LIMIT = 300;

/**
 * @param {{id:string, pattern:string, kind:'choice'|'order', prompt:string, note?:string,
 *   answer:string, yours?:string, why?:string, choices?:string[], tokens?:string[], page:string}} entry
 */
export function addMistake(entry) {
  const list = readStore(KEY, []);
  const prev = list.find(m => m.id === entry.id);
  const next = { ...entry, count: (prev?.count ?? 0) + 1, last: Date.now() };
  writeStore(KEY, [next, ...list.filter(m => m.id !== entry.id)].slice(0, LIMIT));
}

export function useMistakes() {
  const [list, setList] = useStored(KEY, []);
  return {
    mistakes: list,
    removeMistake: (id) => setList(l => l.filter(m => m.id !== id)),
    clearMistakes: () => setList([]),
  };
}

// Shared shape for a missed vocabulary word.
export function vocabMistake(word, choices, yours, page) {
  return {
    id: `vocab:${word.id}`,
    pattern: 'Vocabulary',
    kind: 'choice',
    prompt: word.en,
    note: word.rom,
    answer: word.thai,
    yours,
    why: word.ex ? `Example: ${word.ex}` : '',
    choices: choices?.length ? choices : undefined,
    page,
  };
}

export const MISTAKE_PAGE_NAMES = {
  quiz: 'Quiz', cloze: 'Fill the Blank', scramble: 'Word Scramble',
  'classifier-drop': 'Classifier Drop', 'mistake-hunter': 'Mistake Hunter',
};
