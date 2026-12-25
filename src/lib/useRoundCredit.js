import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { queueAnswer, queueSession } from './saves.js';

const NONE = { answers: 0, correct: 0 };

/**
 * What a round has earned for the signed-in account. Only questions answered while
 * signed in count, so a guest's answers are never credited to whoever signs in
 * later. `value` belongs in the saved round; pass it to `reset` when restoring.
 */
export function useRoundCredit() {
  const { user } = useAuth();
  const [value, setValue] = useState(NONE);
  return {
    value,
    reset: (v) => setValue(v ?? NONE),
    // kind: 'correct' | 'wrong' | 'skipped' (a skip doesn't change the word's progress)
    add: (word, kind) => {
      if (!user) return;
      if (kind !== 'skipped') queueAnswer(user.id, word, kind === 'correct');
      setValue(c => ({ answers: c.answers + 1, correct: c.correct + (kind === 'correct' ? 1 : 0) }));
    },
    // `total` is everything answered in the round, for this browser's weekly tally
    finish: (type, total, secs) => queueSession(user?.id, type, value.answers, value.correct, secs, total),
  };
}
