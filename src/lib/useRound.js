import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { clearReturn, clearRound, loadRound, saveRound, shouldResume } from './rounds.js';

/**
 * Persists an exercise round while it is being played.
 *   const round = useRound('quiz', playing ? snapshot : null, restore)
 * `restore` is called by round.resume(), and once on arrival when the learner came
 * back via the return bar.
 *
 * Each account has its own saved round, and never sees another account's. A
 * guest's round can be picked up after signing in, and then belongs to the account.
 * (App starts the page afresh when an account signs out or is switched.)
 */
export function useRound(page, snapshot, restore) {
  const { user } = useAuth();
  const uid = user === undefined ? undefined : user?.id ?? null; // undefined: still checking
  const [version, setVersion] = useState(0);
  const saved = useMemo(() => {
    void version;
    return uid === undefined ? null : loadRound(page, uid);
  }, [page, uid, version]);

  const fromGuest = useRef(false);
  const resume = useCallback((round) => {
    fromGuest.current = round.owner === null;
    restore(round);
  }, [restore]);

  const arrived = useRef(false);
  useEffect(() => {
    if (uid === undefined || arrived.current) return;
    arrived.current = true;
    if (!shouldResume(page)) return;
    clearReturn();
    const round = loadRound(page, uid);
    if (round) resume(round);
  }, [page, uid, resume]);

  const key = snapshot ? JSON.stringify(snapshot) : null;
  useEffect(() => {
    if (!key || uid === undefined) return;
    if (uid && fromGuest.current) clearRound(page, null); // it moves to the account
    fromGuest.current = uid === null;
    saveRound(page, uid, JSON.parse(key));
  }, [page, key, uid]);

  const refresh = () => setVersion(v => v + 1);
  return {
    saved,
    resume: () => resume(saved),
    refresh,
    discard: () => {
      const round = loadRound(page, uid ?? null);
      if (round) clearRound(page, round.owner);
      fromGuest.current = false;
      refresh();
    },
  };
}
