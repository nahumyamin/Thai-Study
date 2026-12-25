import { supabase } from './supabase.js';
import { XP_VALUES } from './gamification.js';
import { SHARED_IDS, fetchAllRows, isKnownId } from './vocabProgress.js';

// crypto.randomUUID needs https or localhost; getRandomValues does not
const uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c =>
  (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));

const VIOLATES_UNIQUE = '23505';
const check = ({ data, error }) => { if (error) throw error; return data; };

// Prefer the stable word_id; fall back to the Thai text, which finds legacy rows
// without a word_id and words listed under two topics (one row per Thai word).
async function findProgress(userId, wordId, thaiWord) {
  const rows = () => supabase.from('vocab_progress').select('*').eq('user_id', userId);
  if (wordId && !SHARED_IDS.has(wordId)) {
    const row = check(await rows().eq('word_id', wordId).maybeSingle());
    if (row) return row;
  }
  return thaiWord ? check(await rows().eq('thai_word', thaiWord).maybeSingle()) : null;
}

function masteryFor(correct, seen) {
  const accuracy = correct / seen;
  return accuracy >= 0.9 && seen >= 5 ? 5
    : accuracy >= 0.8 && seen >= 4 ? 4
    : accuracy >= 0.7 && seen >= 3 ? 3
    : accuracy >= 0.5 && seen >= 2 ? 2 : 1;
}

const ms = (time) => new Date(time).getTime();
// Postgres keeps microseconds and trims trailing zeros; Date only sees milliseconds
const micros = (time) => (/\.(\d+)/.exec(time)?.[1] ?? '').padEnd(6, '0').slice(3, 6);
const sameTime = (a, b) => !!a && !!b && ms(a) === ms(b) && micros(a) === micros(b);
const markAt = (time, extra) => new Date(time).toISOString().replace('Z', `${extra}Z`);

/**
 * One answer as a retryable job. A new row gets an id of our own, which proves whose
 * it is. An update can only be told apart by the time it writes, which carries random
 * microseconds: a different time proves the write isn't ours, but an equal one could
 * be a coincidence, so it proves nothing.
 * `word` is a vocab item ({ id, thai }) or a Thai string.
 */
export const answerJob = (userId, word, correct, at = Date.now()) => ({
  userId, correct, at,
  wordId: word?.id,
  thaiWord: typeof word === 'string' ? word : word?.thai,
  rowId: uuid(),
  extra: String(1 + Math.floor(Math.random() * 999)).padStart(3, '0'),
  sent: null, // { row, mark }: the last write whose reply never came
});

/**
 * Did the write in job.sent happen? 'yes' and 'no' are only returned when proven.
 * Every write adds exactly one to times_seen and only applies to the count it was
 * based on. So if the count moved by one and the time isn't ours, someone else's
 * write took that place and ours was refused. If our side of the right/wrong counts
 * didn't move, ours was refused too. Otherwise nobody can tell.
 */
function sentOutcome({ sent, rowId, correct }, row) {
  if (!row) return 'no';
  const was = sent.row;
  if (!was) return row.id === rowId ? 'yes' : 'no'; // an insert: is it the row we made?
  if (row.id !== was.id) return 'unknown';
  const moved = (row.times_seen ?? 0) - (was.times_seen ?? 0);
  const side = correct ? 'times_correct' : 'times_incorrect';
  if (moved === 0 || (row[side] ?? 0) === (was[side] ?? 0)) return 'no';
  if (moved === 1 && !sameTime(row.last_seen_at, sent.mark)) return 'no';
  return 'unknown';
}

/**
 * Saves an answer; never throws. Call again with the same job to retry.
 *   { ok: true }                    saved, and counted once
 *   { ok: false, error }            not confirmed: retry
 *   { ok: false, uncertain: true }  it can't be known. The reply was lost, and the
 *     row now looks as if it was saved, but another tab or device could have caused
 *     that. It is not sent again, because that could count it twice.
 */
export async function recordAnswer(job) {
  const { userId, wordId, thaiWord, correct } = job;
  if (!userId || (!thaiWord && !wordId)) return { ok: true };

  try {
    let rekey = true;
    let rechecked = false;
    // A write whose reply was lost is looked up straight away, before anything
    // else can change the row. If that fails too, a later retry starts from here.
    const lost = (error) => {
      if (rechecked) throw error;
      rechecked = true;
    };

    for (let i = 0; i < 8; i++) {
      const row = await findProgress(userId, wordId, thaiWord);

      if (job.sent) {
        const done = sentOutcome(job, row);
        if (done === 'yes') return { ok: true };
        if (done === 'unknown') return { ok: false, uncertain: true };
      }

      if (!row) {
        job.sent = { row: null, mark: markAt(job.at, job.extra) };
        const { error } = await supabase.from('vocab_progress').insert({
          id: job.rowId,
          user_id: userId,
          word_id: wordId && !SHARED_IDS.has(wordId) ? wordId : null,
          thai_word: thaiWord,
          times_seen: 1,
          times_correct: correct ? 1 : 0,
          times_incorrect: correct ? 0 : 1,
          mastery_level: 1,
          last_seen_at: job.sent.mark,
        });
        if (!error) return { ok: true };
        if (!error.code) { lost(error); continue; }
        // A duplicate can be our own earlier insert, so job.sent stays for the next look
        if (error.code === VIOLATES_UNIQUE) continue;
        job.sent = null;
        throw error;
      }

      const seen = (row.times_seen ?? 0) + 1;
      const right = (row.times_correct ?? 0) + (correct ? 1 : 0);
      // Keep word_id / thai_word current when a word was re-keyed or respelled,
      // but never take a row away from another word that still exists.
      const adopt = rekey && wordId && !SHARED_IDS.has(wordId) && (!row.word_id || !isKnownId(row.word_id));
      // An answer saved late never moves "last seen" back
      const time = row.last_seen_at && ms(row.last_seen_at) >= job.at ? ms(row.last_seen_at) + 1 : job.at;
      const before = job.sent;
      job.sent = { row, mark: markAt(time, job.extra) };
      let update = supabase.from('vocab_progress').update({
        ...(adopt ? { word_id: wordId } : {}),
        ...(rekey && thaiWord ? { thai_word: thaiWord } : {}),
        times_seen: seen,
        times_correct: right,
        times_incorrect: (row.times_incorrect ?? 0) + (correct ? 0 : 1),
        mastery_level: masteryFor(right, seen),
        last_seen_at: job.sent.mark,
      }).eq('id', row.id);
      // Only if nobody changed the row since it was read
      update = row.times_seen === null ? update.is('times_seen', null) : update.eq('times_seen', row.times_seen);
      const { data, error } = await update.select('id');
      if (!error) {
        if (data.length) return { ok: true };
        // Refused, unless an earlier copy of this write got there first
        if (!before) job.sent = null;
        continue;
      }
      if (!error.code) { lost(error); continue; }
      if (!before) job.sent = null; // the server answered: this write didn't happen
      if (error.code === VIOLATES_UNIQUE && rekey) { rekey = false; continue; }
      throw error;
    }
    throw new Error('The word’s progress kept changing');
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * A finished round as a retryable job: saveSession() remembers which parts are
 * done, so calling it again only does what is left. { uncertain: true } means the
 * round is saved, but its points may or may not have been added.
 */
export function sessionJob(userId, sessionType, wordsStudied, correctCount, durationSecs) {
  let xp = wordsStudied * XP_VALUES.PER_WORD;
  if (wordsStudied >= 5 && correctCount === wordsStudied) xp += XP_VALUES.PERFECT_BONUS;
  else if (wordsStudied >= 5 && correctCount / wordsStudied >= 0.8) xp += XP_VALUES.ACCURACY_BONUS;
  return {
    userId, xp,
    row: {
      id: uuid(),
      user_id: userId,
      session_type: sessionType,
      words_studied: wordsStudied,
      correct_count: correctCount,
      duration_secs: durationSecs,
      created_at: new Date().toISOString(),
    },
  };
}

export const xpJob = (userId, xp) => ({ userId, xp, rowDone: true, streakDone: true });

export async function saveSession(job) {
  try {
    if (!job.rowDone) {
      const { error } = await supabase.from('study_sessions').insert(job.row);
      // The id is ours, so a duplicate means an earlier attempt got through
      if (error && error.code !== VIOLATES_UNIQUE) throw error;
      job.rowDone = true;
    }
    if (!job.streakDone) {
      await updateStreak(job.userId, job.row.created_at);
      job.streakDone = true;
    }
    if (!job.xpDone && !(await addXP(job))) return { ok: false, uncertain: true };
    job.xpDone = true;
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * Adds job.xp to the total. Returns false when it can't be known whether it was
 * added: after a lost reply, a total that has since grown by job.xp or more could
 * hold our points or ones earned on another device. total_xp alone can't tell them
 * apart, so nothing is claimed and nothing is sent again.
 */
async function addXP(job) {
  let rechecked = false;
  for (let i = 0; i < 8; i++) {
    const profile = check(await supabase.from('profiles').select('total_xp').eq('id', job.userId).maybeSingle());
    if (!profile) throw new Error('No profile to add points to');
    const before = profile.total_xp;
    // Totals only grow, so growing by less than job.xp means ours isn't in there
    if (job.xpFrom !== undefined && (before ?? 0) - (job.xpFrom ?? 0) >= job.xp) return false;
    const unsure = job.xpFrom === before; // an earlier copy of this same write may still land
    job.xpFrom = before;
    let update = supabase.from('profiles').update({ total_xp: (before ?? 0) + job.xp }).eq('id', job.userId);
    update = before === null ? update.is('total_xp', null) : update.eq('total_xp', before);
    const { data, error } = await update.select('id');
    if (!error) {
      if (data.length) return true;
      if (!unsure) delete job.xpFrom; // changed elsewhere: read again
      continue;
    }
    if (error.code) {
      if (!unsure) delete job.xpFrom; // the server answered, so nothing was added
      throw error;
    }
    if (rechecked) throw error;
    rechecked = true; // reply lost: look straight away, before the total moves on
  }
  throw new Error('The points total kept changing');
}

// Today's sentences sent from this page: `lost` means a reply never came,
// `created` means this page made the row, so its bonus is already on its way.
const sentToday = new Map();
const dayState = (userId, day) => {
  const key = `${userId}:${day}`;
  if (!sentToday.has(key)) sentToday.set(key, { lost: false, created: false });
  return sentToday.get(key);
};

// True once, if a reply was lost and the day now has a row. This page or another
// device could have made it, so who earned the bonus can't be known. The sentence
// is no evidence either way: it may have been edited since.
export function bonusInDoubt(userId, day, row) {
  const state = dayState(userId, day);
  const doubt = !!row && state.lost;
  if (row) state.lost = false;
  return doubt;
}

// Replaces a saved sentence only if it is still the one the learner was looking at.
// Resolves to { data }, { data, conflict: true } with the newer one, or { data: null }
// if it has been deleted. Throws when the outcome isn't known.
async function replaceSentence(userId, id, changes, was) {
  const mine = (q) => q.eq('id', id).eq('user_id', userId);
  const update = mine(supabase.from('daily_challenges').update(changes));
  const [data] = check(await (was === null ? update.is('sentence', null) : update.eq('sentence', was)).select());
  if (data) return { data };
  const row = check(await mine(supabase.from('daily_challenges').select('*')).maybeSingle());
  // Already what we wanted to write: an earlier try got through
  return row && row.sentence !== changes.sentence ? { data: row, conflict: true } : { data: row };
}

/**
 * Saves today's sentence. `known` is the saved row the learner is editing, if any.
 * Resolves to null when it could not be confirmed, or to { data } plus
 *   isNew         this call created the day's row, which only one device can do.
 *                 Only then is the first-sentence bonus due. That is once per row, not
 *                 once per day: if the row is deleted, another page can't tell and
 *                 would earn it again. Preventing that needs a record on the server.
 *   bonusUnknown  an earlier reply was lost, so who earned the bonus can't be known.
 *                 Independent of `conflict`: both can be true
 *   conflict      nothing was written: `data` is the different sentence already saved
 */
export async function submitDailyChallenge(userId, { sentence, word1Thai, word2Thai, day, known }) {
  if (!userId || !supabase) return null;
  const state = dayState(userId, day);
  const words = { word1_thai: word1Thai, word2_thai: word2Thai };
  try {
    if (known) {
      const saved = await replaceSentence(userId, known.id, { sentence, ...words }, known.sentence);
      if (saved.data) return { ...saved, bonusUnknown: bonusInDoubt(userId, day, known) };
      // Deleted since: write it again below
    }
    for (let i = 0; i < 2; i++) {
      const { data, error } = await supabase.from('daily_challenges')
        .insert({ user_id: userId, day, sentence, ...words }).select().single();
      if (!error) {
        const isNew = !state.created;
        Object.assign(state, { created: true, lost: false });
        return { data, isNew };
      }
      if (error.code === VIOLATES_UNIQUE) {
        const row = await getDailyChallenge(userId, day);
        if (!row) continue;
        return { data: row, bonusUnknown: bonusInDoubt(userId, day, row), conflict: row.sentence !== sentence };
      }
      if (error.code) throw error;
      state.lost = true; // no reply: look again straight away
    }
  } catch (error) { console.error('submitDailyChallenge:', error); }
  return null;
}

export async function getDailyChallenge(userId, day) {
  if (!userId || !supabase) return null;
  return check(await supabase
    .from('daily_challenges')
    .select('*')
    .eq('user_id', userId)
    .eq('day', day)
    .maybeSingle());
}

// `was` is the sentence being edited. Resolves like replaceSentence, or to null on failure.
export async function updateDailyChallenge(userId, id, sentence, was) {
  if (!userId || !supabase) return null;
  try { return await replaceSentence(userId, id, { sentence }, was); }
  catch (error) { console.error('updateDailyChallenge:', error); return null; }
}

export async function deleteDailyChallenge(userId, id) {
  if (!userId || !supabase) return false;
  const { error } = await supabase
    .from('daily_challenges')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  return !error;
}

export async function getDailyChallengeHistory(userId, limit = 14) {
  if (!userId || !supabase) return [];
  return check(await supabase
    .from('daily_challenges')
    .select('*')
    .eq('user_id', userId)
    .order('day', { ascending: false })
    .limit(limit));
}

const shiftDay = (day, by) => new Date(new Date(day).getTime() + by * 86400000).toISOString().slice(0, 10);
const dayBefore = (day) => shiftDay(day, -1);

// For a session saved after a later day already counted: what the saved sessions
// prove. Days without a session row are never assumed, so this can come out lower
// than what really happened, but not higher.
async function provenRuns(userId, day, last) {
  const rows = await fetchAllRows('study_sessions', 'id, created_at', userId);
  const days = new Set(rows.map(r => new Date(r.created_at).toISOString().slice(0, 10)));
  const runEndingOn = (end) => {
    let run = 0;
    for (let d = end; days.has(d); d = dayBefore(d)) run += 1;
    return run;
  };
  let end = day;
  while (days.has(shiftDay(end, 1))) end = shiftDay(end, 1);
  return { current: runEndingOn(last), around: runEndingOn(end) };
}

/**
 * Marks the session's day as studied. The write only applies if the streak is still
 * as it was read; otherwise it reads again, so another tab's newer day is never
 * overwritten. Safe to repeat: a day that already counted changes nothing.
 */
async function updateStreak(userId, at) {
  const day = at.slice(0, 10);
  for (let i = 0; i < 8; i++) {
    const was = check(await supabase
      .from('profiles')
      .select('streak_count, streak_best, last_active_date')
      .eq('id', userId)
      .maybeSingle());
    if (!was) throw new Error('No profile to update');

    const last = was.last_active_date;
    if (last === day) return; // this day already counted
    const count = was.streak_count ?? 0;
    // A late session can close a gap. The count and best only ever go up for it.
    const late = last && last > day ? await provenRuns(userId, day, last) : null;
    const next = late ? Math.max(count, late.current) : last === dayBefore(day) ? count + 1 : 1;
    const best = Math.max(next, late?.around ?? 0, was.streak_best ?? 0);
    if (late && next === count && best === was.streak_best) return;

    let update = supabase.from('profiles').update({
      streak_count: next,
      streak_best: best,
      last_active_date: late ? last : day,
    }).eq('id', userId);
    for (const [column, value] of Object.entries(was)) update = value === null ? update.is(column, null) : update.eq(column, value);
    if (check(await update.select('id')).length) return;
  }
  throw new Error('The streak kept changing');
}

// ── Achievements ──────────────────────────────────────────────────

/**
 * Inserts any achievements in earnedIds that aren't already in existingIds.
 * Pass existingIds (array of achievement_id strings) to avoid an extra DB round-trip.
 * Returns the list of newly inserted achievement IDs.
 */
export async function unlockAchievements(userId, earnedIds, existingIds = null) {
  if (!userId || !supabase || !earnedIds?.size) return [];

  let existingSet;
  if (existingIds !== null) {
    existingSet = new Set(existingIds);
  } else {
    const { data } = await supabase
      .from('achievements').select('achievement_id').eq('user_id', userId);
    existingSet = new Set(data?.map(a => a.achievement_id) ?? []);
  }

  const newIds = [...earnedIds].filter(id => !existingSet.has(id));
  if (!newIds.length) return [];

  const { error } = await supabase.from('achievements').insert(
    newIds.map(achievement_id => ({ user_id: userId, achievement_id }))
  );
  return error ? [] : newIds; // not saved: they are offered again next time
}
