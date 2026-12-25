// ─────────────────────────────────────────────────────────────────
// What the learner did, kept in this browser: the last activity (for "Continue")
// and a small per-day tally (for the weekly goal). Works for guests too.
// ─────────────────────────────────────────────────────────────────
import { readStore, writeStore } from './storage.js';

export const LAST_KEY = 'thai-study-last';
export const DAYS_KEY = 'thai-study-days';
export const WEEK_GOAL_KEY = 'thai-study-week-goal';

export function setLastActivity(page, search = '') {
  writeStore(LAST_KEY, { page, search, at: Date.now() });
}

const pad = (n) => String(n).padStart(2, '0');
// Local calendar day, so an evening session counts for the right day
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Adds answers to today's tally. `answers: 0` still marks the day as studied.
export function logStudy(answers = 0) {
  const all = readStore(DAYS_KEY, {});
  const today = dayKey();
  const next = { ...all, [today]: (all[today] ?? 0) + answers };
  const keep = Object.keys(next).sort().slice(-60);
  writeStore(DAYS_KEY, Object.fromEntries(keep.map(k => [k, next[k]])));
}

// The seven days of the week containing `now`, Monday first
export function weekDays(now = new Date()) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}
