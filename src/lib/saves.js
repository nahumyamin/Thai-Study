// ─────────────────────────────────────────────────────────────────
// Saving to the account without holding up the learner. Each answer or finished
// round goes into one queue, runs in order, and stays listed until the server has
// confirmed it, so a page can say truthfully what is saved and offer a retry.
// Every item belongs to the account that earned it and is never sent for another.
// ─────────────────────────────────────────────────────────────────
import { useSyncExternalStore } from 'react';
import { supabase } from './supabase.js';
import { answerJob, recordAnswer, saveSession, sessionJob, xpJob } from './progress.js';
import { logStudy } from './activity.js';

const TIMEOUT = 15_000;
const items = new Map();    // token -> { token, userId, kind, word?, status: 'saving' | 'failed' | 'uncertain', send, work }
const outcome = new Map();  // token -> 'saved' | 'uncertain' | 'discarded'
const listeners = new Set();
let snapshot = { items: [], outcome };
let queue = Promise.resolve();
let lastToken = 0;
let lastTime = 0;

const warnBeforeLeaving = (e) => { e.preventDefault(); };
function emit() {
  snapshot = { items: [...items.values()].map(i => ({ ...i })), outcome };
  if (items.size) window.addEventListener('beforeunload', warnBeforeLeaving);
  else window.removeEventListener('beforeunload', warnBeforeLeaving);
  listeners.forEach(l => l());
}

function settle(item, status) {
  if (!items.has(item.token)) return;
  if (status === 'failed') item.status = 'failed';
  else if (status === 'uncertain') { item.status = 'uncertain'; outcome.set(item.token, status); } // listed until dismissed
  else { items.delete(item.token); if (!outcome.has(item.token)) outcome.set(item.token, status); }
  emit();
}

async function attempt(item) {
  // One request at a time: a retry waits for an attempt that is still under way
  item.work ??= (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user?.id !== item.userId) return { ok: false };
    return item.send();
  })().catch(error => ({ ok: false, error })).finally(() => { item.work = null; });
  const { work } = item;
  // A reply that arrives after the timeout still counts
  work.then(r => { if (r.ok) settle(item, 'saved'); else if (r.uncertain) settle(item, 'uncertain'); });
  const result = await Promise.race([work, new Promise(r => { setTimeout(r, TIMEOUT, { ok: false }); })]);
  settle(item, result.ok ? 'saved' : result.uncertain ? 'uncertain' : 'failed');
  return !!(result.ok || result.uncertain);
}

async function run(item) {
  if (item.status !== 'saving' || !items.has(item.token)) return;
  // Answers to one word go in the order given, so a retry can tell whether the
  // earlier answer had reached the server.
  if (item.word) {
    for (const prev of [...items.values()]) {
      if (prev.token >= item.token) break;
      if (prev.userId === item.userId && prev.status !== 'uncertain' && prev.word?.thai === item.word.thai && !(await attempt(prev))) { settle(item, 'failed'); return; }
    }
  }
  await attempt(item);
}

function add(item) {
  item.token = ++lastToken;
  item.status = 'saving';
  items.set(item.token, item);
  emit();
  queue = queue.then(() => run(item));
  return item.token;
}

// Both return a token for saveStatus(), or null for guests, who have nothing to save to.
export function queueAnswer(userId, word, correct) {
  if (!userId) return null;
  lastTime = Math.max(Date.now(), lastTime + 1); // in the order given
  const job = answerJob(userId, word, correct, lastTime);
  return add({ userId, kind: 'answer', word, send: () => recordAnswer(job) });
}

// `studied` is for this browser's weekly tally, which includes answers given as a guest
export function queueSession(userId, type, words, correct, secs, studied = words) {
  logStudy(studied);
  if (!userId || !words) return null;
  const job = sessionJob(userId, type, words, correct, secs);
  return add({ userId, kind: 'round', send: () => saveSession(job) });
}

export function queueXP(userId, amount) {
  if (!userId) return null;
  const job = xpJob(userId, amount);
  return add({ userId, kind: 'points', send: () => saveSession(job) });
}

// The points for today's first sentence may or may not have been given
export function reportUnknownBonus(userId) {
  const token = ++lastToken;
  items.set(token, { token, userId, kind: 'points', status: 'uncertain' });
  outcome.set(token, 'uncertain');
  emit();
}

export function retrySaves(userId) {
  items.forEach(item => {
    if (item.userId !== userId || item.status !== 'failed') return;
    item.status = 'saving';
    queue = queue.then(() => run(item));
  });
  emit();
}

// Stops trying. A request that timed out may still reach the server afterwards.
export function discardSaves(list) {
  list.forEach(({ token }) => { const item = items.get(token); if (item) settle(item, 'discarded'); });
}

// Resolves once an item is 'saved', 'uncertain' or 'discarded'; a failure keeps waiting
export function finished(token) {
  return new Promise(resolve => {
    const look = () => {
      if (!outcome.has(token)) return;
      listeners.delete(look);
      resolve(outcome.get(token));
    };
    listeners.add(look);
    look();
  });
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export function useSaves(userId) {
  const snap = useSyncExternalStore(subscribe, () => snapshot);
  const mine = snap.items.filter(i => i.userId === userId);
  return {
    unsaved: mine,
    failed: mine.filter(i => i.status === 'failed'),
    // In doubt for good: never sent again, but listed until someone acknowledges it
    uncertain: mine.filter(i => i.status === 'uncertain'),
    othersUncertain: snap.items.filter(i => i.userId !== userId && i.status === 'uncertain'),
    // Work from an account that is no longer signed in here
    others: snap.items.filter(i => i.userId !== userId && i.status === 'failed'),
    statusOf: (token) => snap.items.find(i => i.token === token)?.status ?? snap.outcome.get(token),
  };
}

const plural = (n, noun) => n > 0 && `${n} ${noun}${n === 1 ? '' : 's'}`;
const join = (parts) => {
  const said = parts.filter(Boolean);
  return said.length < 3 ? said.join(' and ') : `${said.slice(0, -1).join(', ')} and ${said.at(-1)}`;
};
const count = (list, kind) => list.filter(i => i.kind === kind).length;
const bonus = (list) => count(list, 'points') > 0 && 'the points for your daily sentence';

export function describeSaves(list) {
  return join([plural(count(list, 'answer'), 'answer'), plural(count(list, 'round'), 'round total'), bonus(list)]);
}

// Only a round's points can be in doubt: the round itself has an id of its own
export function describeUncertain(list) {
  const rounds = plural(count(list, 'round'), 'round');
  return join([plural(count(list, 'answer'), 'answer'), rounds && `the points from ${rounds}`, bonus(list)]);
}
