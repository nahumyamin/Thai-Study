// ─────────────────────────────────────────────────────────────────
// Unfinished rounds. Each practice tool saves its round here as it goes, so a
// learner can exit, look something up in the reference, or close the tab, and
// come back to the same question.
// ─────────────────────────────────────────────────────────────────
import { readStore, writeStore } from './storage.js';

const KEY = 'thai-study-rounds';
const RETURN_KEY = 'thai-study-return';
const MAX_AGE = 14 * 24 * 60 * 60 * 1000;

// One slot per activity and owner: an account id, or null for a guest
const slot = (page, owner) => (owner ? `${page}:${owner}` : page);

export function saveRound(page, owner, round) {
  const all = readStore(KEY, {});
  writeStore(KEY, { ...all, [slot(page, owner)]: { ...round, savedAt: Date.now() } });
}

// The person's own round, or else one started as a guest. Never another account's.
export function loadRound(page, uid) {
  const all = readStore(KEY, {});
  for (const owner of uid ? [uid, null] : [null]) {
    const round = all[slot(page, owner)];
    if (round && Date.now() - (round.savedAt ?? 0) <= MAX_AGE) return { ...round, owner };
  }
  return null;
}

export function clearRound(page, owner) {
  const all = { ...readStore(KEY, {}) };
  if (!(slot(page, owner) in all)) return;
  delete all[slot(page, owner)];
  writeStore(KEY, all);
}

// "Look it up, then come back": remembers which activity to return to.
export function setReturn(page, label) {
  writeStore(RETURN_KEY, { page, label, resume: false });
}
export function getReturn() {
  return readStore(RETURN_KEY, null);
}
export function clearReturn() {
  writeStore(RETURN_KEY, null);
}
export function markResume() {
  const r = getReturn();
  if (r) writeStore(RETURN_KEY, { ...r, resume: true });
}
// True once, right after the learner pressed the return bar.
export function shouldResume(page) {
  const r = getReturn();
  return !!(r && r.resume && r.page === page);
}
