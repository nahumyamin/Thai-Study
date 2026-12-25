import { useEffect } from 'react';

/**
 * Keeps keyboard and screen-reader focus with the learner during a round.
 * - Answered: focus moves to the next-step button, scrolling only as far as needed
 *   so the marked choices stay on screen with the explanation.
 * - New question: focus moves to the element marked data-question, unless a text
 *   field on the question has already taken it.
 * `question` is the question's index, or null when no round is being played.
 */
export function useQuestionFocus(nextRef, answered, question) {
  useEffect(() => {
    if (!answered) return;
    const el = nextRef.current;
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest' });
  }, [answered, nextRef]);

  useEffect(() => {
    if (question === null) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    const el = document.querySelector('[data-question]');
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'nearest' });
  }, [question]);
}
