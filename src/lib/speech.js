// Thai text-to-speech with a shared speed preference.
import { readStore, writeStore } from './storage.js';

const KEY = 'thai-study-speech-rate';
export const RATES = [
  { value: 0.6, label: 'Slow' },
  { value: 0.85, label: 'Normal' },
  { value: 1, label: 'Fast' },
];
export const getRate = () => readStore(KEY, 0.85);
export const setRate = (r) => writeStore(KEY, r);
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speakThai(text, { rate, onStart, onEnd, onError } = {}) {
  if (!canSpeak()) { onError?.('unsupported'); return; }
  const ss = window.speechSynthesis;
  ss.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'th-TH';
  utt.rate = rate ?? getRate();
  const voice = ss.getVoices?.().find(v => v.lang?.toLowerCase().startsWith('th'));
  if (voice) utt.voice = voice;
  let started = false;
  utt.onstart = () => { started = true; onStart?.(); };
  utt.onend = () => {
    onEnd?.();
    // Ending without ever starting means the browser could not speak it
    if (!started) onError?.('not-started');
  };
  utt.onerror = (e) => {
    onEnd?.();
    if (e.error !== 'canceled' && e.error !== 'interrupted') onError?.(e.error);
  };
  ss.speak(utt);
}
