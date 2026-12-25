// ─────────────────────────────────────────────────────────────────
// Reading saved word progress, and matching its rows to vocabulary words.
// ─────────────────────────────────────────────────────────────────
import { supabase } from './supabase.js';
import { REVIEW_INTERVALS } from './gamification.js';
import { allVocab } from '../data/vocab.js';

const byId = new Map();
allVocab.forEach(w => byId.set(w.id, [...(byId.get(w.id) ?? []), w]));
const byThai = new Map();
allVocab.forEach(w => { if (!byThai.has(w.thai)) byThai.set(w.thai, w); });

// Ids used by two different words. Progress for these is matched by Thai spelling.
export const SHARED_IDS = new Set([...byId].filter(([, ws]) => ws.length > 1).map(([id]) => id));
export const isKnownId = (id) => byId.has(id);

export function wordForRow(row) {
  const sameId = byId.get(row.word_id) ?? [];
  if (sameId.length === 1) return sameId[0];
  return sameId.find(w => w.thai === row.thai_word) ?? byThai.get(row.thai_word) ?? sameId[0] ?? null;
}

// Every vocabulary word that has progress, as { word, row }. A Thai word listed
// under two topics has one row, which counts for both entries.
export function studiedWords(rows) {
  const rowById = new Map(rows.filter(r => r.word_id).map(r => [r.word_id, r]));
  const rowByThai = new Map(rows.map(r => [r.thai_word, r]));
  return allVocab
    .map(word => ({ word, row: (SHARED_IDS.has(word.id) ? null : rowById.get(word.id)) ?? rowByThai.get(word.thai) }))
    .filter(x => x.row);
}

// One row per word: the one recordAnswer would update. A respelled word can have
// an old row as well, which would otherwise stay due for ever.
function currentRows(rows) {
  const chosen = new Map();
  rows.forEach(row => {
    const word = wordForRow(row);
    if (word && (!chosen.has(word) || row.word_id === word.id)) chosen.set(word, row);
  });
  return [...chosen];
}

// Words whose review interval has passed, most overdue first
export function dueWords(rows, now = Date.now()) {
  return currentRows(rows)
    .map(([word, row]) => {
      const overdueBy = now - new Date(row.last_seen_at).getTime() - (REVIEW_INTERVALS[row.mastery_level] ?? 0) * 3_600_000;
      return overdueBy >= 0 ? { word, overdueBy } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.overdueBy - a.overdueBy)
    .map(d => d.word);
}

/**
 * All of a user's rows from a table. The server caps the rows in one response
 * (Supabase's default is 1,000), so this walks the table by id until it has the
 * number of rows the server reported. It works whatever the cap is.
 * Throws on any failure: a partial result would show wrong counts.
 */
export async function fetchAllRows(table, columns, userId) {
  const rows = [];
  let total = null;
  for (;;) {
    let q = supabase.from(table).select(columns, total === null ? { count: 'exact' } : undefined).eq('user_id', userId);
    if (rows.length) q = q.gt('id', rows[rows.length - 1].id);
    const { data, error, count } = await q.order('id', { ascending: true }).limit(1000);
    if (error) throw error;
    if (total === null) total = count ?? Infinity;
    rows.push(...data);
    if (!data.length || rows.length >= total) return rows;
  }
}

export const fetchProgress = (userId, columns = '*') => fetchAllRows('vocab_progress', columns, userId);
