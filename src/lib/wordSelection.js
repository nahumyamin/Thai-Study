// ─────────────────────────────────────────────────────────────────
// Which words an activity should use. A selection is an array of keys:
//   []            every word
//   'starred'     My List
//   'list:<id>'   a custom list
//   'pick:<a|b>'  exact words, e.g. weak words sent from the dashboard
//   '<topic>'     a vocabulary topic
// Several keys combine (union), so "Food + Coffee shop" works.
// ─────────────────────────────────────────────────────────────────
import { allVocab } from '../data/vocab.js';
import { topicEn } from '../data/topicLabels.js';
import { writeStore } from './storage.js';

export function wordsFor(selection, { starred, lists = [] }, source = allVocab) {
  if (!selection.length) return source;
  const topicKeys = new Set();
  const exact = new Set(); // words chosen by their Thai text
  selection.forEach(key => {
    if (key === 'starred') starred?.forEach(w => exact.add(w));
    else if (key.startsWith('list:')) lists.find(l => `list:${l.id}` === key)?.words.forEach(w => exact.add(w));
    else if (key.startsWith('pick:')) key.slice(5).split('|').forEach(w => exact.add(w));
    else topicKeys.add(key);
  });
  // A few Thai words are listed under two topics. A chosen topic keeps all its
  // entries; an exact word adds one entry, and none if a chosen topic has it.
  source.forEach(w => { if (topicKeys.has(w.topic)) exact.delete(w.thai); });
  return source.filter(w => topicKeys.has(w.topic) || exact.delete(w.thai));
}

export function labelFor(key, lists = []) {
  if (key === 'starred') return 'My List';
  if (key.startsWith('list:')) return lists.find(l => `list:${l.id}` === key)?.name ?? 'Deleted list';
  if (key.startsWith('pick:')) return 'Words to practise';
  return topicEn(key);
}

export function summarise(selection, lists = []) {
  if (!selection.length) return 'All topics';
  const names = selection.map(k => labelFor(k, lists));
  return names.length <= 2 ? names.join(' + ') : `${names.slice(0, 2).join(', ')} + ${names.length - 2} more`;
}

export const selectionKey = (page) => `thai-study-topics-${page}`;

// Preselect words for another activity, e.g. "practise this list in Quiz".
export function presetSelection(page, selection) {
  writeStore(selectionKey(page), selection);
}
