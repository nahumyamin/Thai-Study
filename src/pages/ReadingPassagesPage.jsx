import { useState, useRef, useCallback, useMemo, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { PASSAGES, passageLevel } from '../data/passages.js';
import { PASSAGE_TRANSLATIONS } from '../data/passageTranslations.js';
import { POS_CATEGORIES, POS_LEXICON } from '../data/posLexicon.js';
import { segmentParagraph } from '@/lib/segmentThai.js';
import { allVocab } from '../data/vocab.js';
import { Separator } from '@/components/ui/separator';
import { useSearchParams } from 'react-router-dom';
import { logStudy } from '@/lib/activity.js';
import { BookType, Check, Languages, Pause, Play, Repeat, RotateCcw, Search, Square, Volume2 } from 'lucide-react';
import { TOPIC_GROUPS } from '../data/topicLabels.js';
import { Button } from '@/components/ui/button';
import OptionGroup from '@/components/OptionGroup.jsx';
import SpeakButton from '@/components/SpeakButton.jsx';
import AddToList from '@/components/AddToList.jsx';
import { canSpeak, getRate, RATES, setRate } from '@/lib/speech.js';
import { useRomaji } from '../context/RomajiContext.jsx';
import { useScrollTopOnChange } from '@/lib/useScrollTopOnChange.js';
import PassageFontControl, { FONT_MIN, FONT_MAX } from '@/components/PassageFontControl.jsx';
import { cn } from '@/lib/utils';
import { readRaw, writeRaw } from '@/lib/storage.js';

// Skips values already in place, so just opening the page never writes
const keep = (key, value, initial) => { if ((readRaw(key) ?? initial) !== value) writeRaw(key, value); };

// ── Vocab tokenizer ───────────────────────────────────────────────
const vocabMap = new Map();
allVocab.forEach(w => vocabMap.set(w.thai, w));
const vocabSet = new Set(vocabMap.keys());

const POS_COLOR = Object.fromEntries(POS_CATEGORIES.map(c => [c.id, c.color]));
// Non-colour cue: a short code under each highlighted word, explained in the legend
const POS_CODE = { n: 'N', pron: 'Pr', v: 'V', adj: 'Aj', adv: 'Av', prep: 'Pp', conj: 'Cj', part: 'Pt', clf: 'Cl', other: '·' };
const THAI_RE = /[฀-๿]/;

// Tokenize a paragraph into words (shared segmentation in lib/segmentThai),
// tagging each token with its study-vocab definition, part of speech, and
// absolute character offset into the full passage text (so speech-boundary
// char indices can be mapped back to the rendered tokens for karaoke-style
// highlighting).
function tokenizeWithOffsets(text, base) {
  return segmentParagraph(text, vocabSet).map(t => ({
    text: t.text,
    def: vocabMap.get(t.text) || null,
    start: base + t.start,
    end: base + t.end,
    pos: t.isWordLike
      ? (POS_LEXICON[t.text] ?? (THAI_RE.test(t.text) ? 'other' : null))
      : null,
  }));
}

// Split the passage into paragraphs (on blank lines) while keeping every
// token's offset absolute within the original string passed to the utterance.
function buildParagraphs(text) {
  const paras = [];
  let cursor = 0;
  for (const part of text.split(/(\n\n+)/)) {
    if (part === '') continue;
    if (/^\n\n+$/.test(part)) { cursor += part.length; continue; }
    paras.push(tokenizeWithOffsets(part, cursor));
    cursor += part.length;
  }
  return paras;
}

// End offset of the word starting at `start`: use the engine-provided length
// when available, otherwise run to the next whitespace (Thai chunks are
// space-delimited), so the whole spoken chunk highlights.
function chunkEnd(text, start, len) {
  if (len > 0) return start + len;
  let j = start;
  while (j < text.length && !/\s/.test(text[j])) j++;
  return Math.max(j, start + 1);
}

// In-passage data table (e.g. the loan-repayment comparison). Cells hold Thai
// text plus an optional footnote and English translation. Sizes are in `em`
// so the table follows the passage font-size control.
function PassageTable({ table, showTranslation }) {
  return (
    <div className="my-5 overflow-x-auto">
      <table className="w-full border-collapse leading-normal text-[0.85em]">
        <thead>
          <tr>
            {table.headers.map((h, i) => (
              <th key={i} className="border border-border bg-muted/60 px-3 py-2 text-left font-semibold">
                {h.th}
                {showTranslation && h.en && (
                  <span className="block font-normal text-muted-foreground text-[0.85em]">{h.en}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci} className="border border-border px-3 py-2 align-top">
                  {cell.th}
                  {cell.note && (
                    <span className="block text-[0.8em] text-muted-foreground">{cell.note}</span>
                  )}
                  {showTranslation && cell.en && (
                    <span className="block text-muted-foreground text-[0.85em]">{cell.en}</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Legend for grammar-highlight mode: one code + colour per part of speech.
function GrammarLegend() {
  return (
    <div className="mb-5 p-4 rounded-lg border border-border bg-muted">
      <p className="text-sm mb-2">Each word carries a code for its part of speech.</p>
      <ul className="flex flex-wrap gap-x-5 gap-y-2">
        {POS_CATEGORIES.map(c => (
          <li key={c.id} className="flex items-center gap-2 text-sm">
            <span
              className="inline-flex h-6 min-w-7 items-center justify-center rounded-sm px-1 text-xs font-semibold text-foreground"
              style={{ backgroundColor: c.color + '33', boxShadow: `inset 0 -2px 0 ${c.color}` }}
            >
              {POS_CODE[c.id]}
            </span>
            {c.label} <span lang="th" className="font-thai-display">{c.th}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PassageText({ paragraphs, onWordClick, activeWord, spokenRange, translations, showTranslation, table, showGrammar }) {
  const isSpoken = (tok) => spokenRange && tok.start < spokenRange.end && tok.end > spokenRange.start;
  const grammarStyle = (tok, spoken) =>
    showGrammar && tok.pos ? { backgroundColor: spoken ? undefined : POS_COLOR[tok.pos] + '26', boxShadow: `inset 0 -2px 0 ${POS_COLOR[tok.pos]}` } : undefined;
  const code = (tok) => showGrammar && tok.pos && tok.pos !== 'other'
    ? <span className="ml-px align-super text-[max(12px,0.55em)] leading-none font-sans font-semibold select-none" aria-hidden>{POS_CODE[tok.pos]}</span>
    : null;
  return (
    <div>
      {paragraphs.map((toks, pi) => (
        <div key={pi} className={pi < paragraphs.length - 1 ? 'mb-5' : ''}>
          <p lang="th" style={{ lineHeight: 2.2 }}>
            {toks.map((tok, ti) => {
              const spoken = isSpoken(tok);
              const spokenCls = spoken && 'bg-primary/40 outline-2 outline-foreground rounded-[3px]';
              if (!tok.def) {
                return (
                  <span key={ti} style={grammarStyle(tok, spoken)} className={cn(spokenCls)}>
                    {tok.text}{code(tok)}
                  </span>
                );
              }
              const isActive = activeWord === tok.text;
              return (
                <span
                  key={ti}
                  data-word
                  role="button"
                  tabIndex={0}
                  aria-expanded={isActive}
                  style={grammarStyle(tok, spoken)}
                  className={cn(
                    'cursor-pointer rounded-sm transition-colors underline decoration-dotted decoration-1 underline-offset-[0.35em] hover:bg-accent hover:decoration-solid',
                    isActive && 'bg-accent decoration-solid decoration-2',
                    spokenCls,
                  )}
                  onClick={(e) => onWordClick(tok, e)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWordClick(tok, e); } }}
                >
                  {tok.text}{code(tok)}
                </span>
              );
            })}
          </p>
          {showTranslation && translations?.[pi] && (
            <p className="text-foreground text-[0.9em] leading-[1.7] border-l-2 border-primary pl-3 mt-1">
              {translations[pi]}
            </p>
          )}
          {table && table.afterParagraph === pi + 1 && (
            <PassageTable table={table} showTranslation={showTranslation} />
          )}
        </div>
      ))}
    </div>
  );
}

// ── Difficulty styling ────────────────────────────────────────────
// High-contrast badge: dark-on-light / light-on-dark
const DIFF_BADGE = {
  beginner:
    'text-green-900 bg-green-100 border-green-300 dark:text-green-200 dark:bg-green-900/60 dark:border-green-700',
  intermediate:
    'text-amber-900 bg-amber-100 border-amber-300 dark:text-amber-200 dark:bg-amber-900/60 dark:border-amber-700',
  advanced:
    'text-red-900 bg-red-100 border-red-300 dark:text-red-200 dark:bg-red-900/60 dark:border-red-700',
};

const LEVEL_MARK = { beginner: '●○○', intermediate: '●●○', advanced: '●●●' };

function DifficultyBadge({ level, className }) {
  return (
    <span className={cn(
      'text-xs font-semibold capitalize px-2 py-0.5 rounded border shrink-0',
      DIFF_BADGE[level] || DIFF_BADGE.intermediate,
      className
    )}>
      <span aria-hidden className="mr-1">{LEVEL_MARK[level]}</span>{level}
    </span>
  );
}

// ── Parse title into Thai + English parts ─────────────────────────
function parseTitle(title) {
  const sep = title.indexOf(' — ');
  if (sep === -1) return { thai: '', en: title };
  return { thai: title.slice(0, sep), en: title.slice(sep + 3) };
}

// ── Browse helpers ────────────────────────────────────────────────
const LEVELS = ['beginner', 'intermediate', 'advanced'];
const LENGTHS = [
  { id: 'short',  label: 'Short',  hint: 'under 1,200 characters', test: n => n < 1200 },
  { id: 'medium', label: 'Medium', hint: '1,200 to 1,700',         test: n => n >= 1200 && n <= 1700 },
  { id: 'long',   label: 'Long',   hint: 'over 1,700',             test: n => n > 1700 },
];
const lengthOf = (p) => LENGTHS.find(l => l.test(p.text.length));

// A passage's topic is the vocabulary topic that supplies most of its words,
// ignoring general words that turn up everywhere.
let topicCache = null;
function passageTopics() {
  if (topicCache) return topicCache;
  const spread = new Map(allVocab.map(w => [w, PASSAGES.filter(p => p.text.includes(w.thai)).length]));
  topicCache = PASSAGES.map(p => {
    const score = {};
    allVocab.forEach(w => {
      if (w.topic !== 'grammar' && p.text.includes(w.thai)) score[w.topic] = (score[w.topic] ?? 0) + 1 / spread.get(w);
    });
    const best = Object.entries(score).sort((x, y) => y[1] - x[1])[0]?.[0];
    return TOPIC_GROUPS.find(g => best in g.topics) ?? TOPIC_GROUPS[0];
  });
  return topicCache;
}

function PassageCard({ passage, idx, topic, onSelect }) {
  const { thai, en } = parseTitle(passage.title);
  return (
    <button
      type="button"
      onClick={() => onSelect(idx)}
      className="text-left rounded-lg border border-border bg-card hover:border-foreground hover:bg-accent transition-colors p-5 flex flex-col gap-3 w-full cursor-pointer"
    >
      <span>
        <span className="block font-serif text-xl text-foreground leading-snug">{en}</span>
        <span lang="th" className="block font-thai-display text-lg text-muted-foreground">{thai}</span>
      </span>
      <span lang="th" className="text-base text-muted-foreground line-clamp-2 flex-1">{passage.text.slice(0, 110)}…</span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
        <DifficultyBadge level={passageLevel(passage)} />
        <span>{topic.label}</span>
        <span>{lengthOf(passage).label}</span>
        {passage.questions.length > 0 && <span>{passage.questions.length} questions</span>}
      </span>
    </button>
  );
}

// ── Main component ────────────────────────────────────────────────
// Filters and the open passage live in the URL (?level=…&topic=…&length=…&q=…&p=…),
// so Back, a refresh or a shared link all keep them.
export default function ReadingPassagesPage({ showPage }) {
  const [params, setParams] = useSearchParams();
  const openIdx = Number(params.get('p')) - 1;
  const selectedIdx = params.get('p') && PASSAGES[openIdx] ? openIdx : null;
  const levelFilter = params.get('level') ?? '';
  const topicFilter = params.get('topic') ?? '';
  const lengthFilter = params.get('length') ?? '';
  const query = params.get('q') ?? '';

  const setParam = useCallback((changes, options) => {
    setParams(prev => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([k, v]) => { if (v) next.set(k, v); else next.delete(k); });
      return next;
    }, options);
  }, [setParams]);

  const [speaking, setSpeaking]       = useState(false);
  const [audioError, setAudioError]   = useState(false);
  const [rate, setRateState]          = useState(getRate);
  const [repeat, setRepeat]           = useState(false);
  const repeatRef                     = useRef(false);
  const startAt                       = useRef(0);
  const [popup, setPopup]             = useState(null);
  const { showRomaji } = useRomaji();
  const [activeWord, setActiveWord]   = useState(null);
  const [paused, setPaused]           = useState(false);
  const [spokenRange, setSpokenRange] = useState(null);
  const [fontScale, setFontScale]     = useState(() => {
    const v = parseFloat(readRaw('passage-font-scale'));
    return v >= FONT_MIN && v <= FONT_MAX ? v : FONT_MIN;
  });
  const [showTranslation, setShowTranslation] = useState(
    () => readRaw('passage-show-translation') === '1'
  );
  const [showGrammar, setShowGrammar] = useState(
    () => readRaw('passage-show-grammar') === '1'
  );
  const popupRef = useRef();
  const currentUtt = useRef(null);
  const speakRef = useRef(null);

  // Stop any speech if the user leaves the passages page entirely.
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  useEffect(() => {
    keep('passage-font-scale', String(fontScale), String(FONT_MIN));
  }, [fontScale]);

  useEffect(() => {
    keep('passage-show-translation', showTranslation ? '1' : '0', '0');
  }, [showTranslation]);

  useEffect(() => {
    keep('passage-show-grammar', showGrammar ? '1' : '0', '0');
  }, [showGrammar]);

  // Selecting a passage / going back swaps the view without a route change,
  // so reset scroll to the top of the new view.
  useScrollTopOnChange(selectedIdx);

  const stopSpeech = useCallback(() => {
    if (currentUtt.current) { currentUtt.current.onend = null; currentUtt.current = null; }
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setPaused(false);
    setSpokenRange(null);
  }, []);

  const selectPassage = useCallback((idx) => {
    stopSpeech();
    startAt.current = 0;
    setAudioError(false);
    setParam({ p: String(idx + 1) });
    setPopup(null);
    setActiveWord(null);
  }, [stopSpeech, setParam]);

  const goBack = useCallback(() => {
    stopSpeech();
    setParam({ p: '' });
    setPopup(null);
    setActiveWord(null);
  }, [stopSpeech, setParam]);

  // Opening a passage marks the day as studied
  useEffect(() => { if (selectedIdx !== null) logStudy(0); }, [selectedIdx]);

  // Browser Back closes the passage without calling goBack
  useEffect(() => {
    window.speechSynthesis?.cancel();
  }, [selectedIdx]);

  // Speaks from a character offset, so changing speed continues mid-passage.
  const speakFrom = useCallback((from, speed) => {
    if (selectedIdx === null) return;
    if (!canSpeak()) { setAudioError(true); return; }
    const ss = window.speechSynthesis;
    ss.cancel();
    const text = PASSAGES[selectedIdx].text;
    const utt = new SpeechSynthesisUtterance(text.slice(from));
    utt.lang = 'th-TH';
    utt.rate = speed;
    const done = () => { setSpeaking(false); setPaused(false); setSpokenRange(null); };
    let started = false;
    utt.onstart = () => { started = true; setSpeaking(true); setPaused(false); setAudioError(false); };
    utt.onend = () => {
      startAt.current = 0;
      // Ending without ever starting means the browser could not speak it
      if (!started) { done(); setAudioError(true); return; }
      if (repeatRef.current) speakRef.current?.(0, getRate());
      else done();
    };
    utt.onerror = (e) => {
      done();
      if (e.error === 'canceled' || e.error === 'interrupted') return;
      setAudioError(true);
    };
    utt.onboundary = (e) => {
      if (e.name && e.name !== 'word') return;
      const start = from + (e.charIndex ?? 0);
      startAt.current = start;
      setSpokenRange({ start, end: chunkEnd(text, start, e.charLength || 0) });
    };
    // A cancelled utterance may still fire `end`; it must not trigger a repeat.
    if (currentUtt.current) { currentUtt.current.onend = null; currentUtt.current.onerror = null; currentUtt.current.onboundary = null; }
    currentUtt.current = utt;
    // Chrome drops speak() called in the same tick as cancel(); defer it.
    setTimeout(() => { if (currentUtt.current === utt) ss.speak(utt); }, 60);
  }, [selectedIdx]);

  useEffect(() => { speakRef.current = speakFrom; }, [speakFrom]);

  const handleSpeak = useCallback(() => { startAt.current = 0; speakFrom(0, getRate()); }, [speakFrom]);

  const changeRate = (value) => {
    setRate(value);
    setRateState(value);
    if (speaking) speakFrom(startAt.current, value);
  };
  const toggleRepeat = () => { repeatRef.current = !repeatRef.current; setRepeat(repeatRef.current); };

  const pauseSpeech  = useCallback(() => { window.speechSynthesis?.pause();  setPaused(true);  }, []);
  const resumeSpeech = useCallback(() => { window.speechSynthesis?.resume(); setPaused(false); }, []);
  // Reset: restart reading from the beginning.
  const resetSpeech  = useCallback(() => { handleSpeak(); }, [handleSpeak]);

  const handleWordClick = useCallback((tok, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    returnFocus.current = e.currentTarget;
    setActiveWord(tok.text);
    setPopup({ word: tok.def, anchor: { left: rect.left, top: rect.top, bottom: rect.bottom } });
  }, []);

  const returnFocus = useRef(null);
  const closePopup = () => { setPopup(null); setActiveWord(null); };
  useEffect(() => {
    if (!popup) return;
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.target.closest?.('[role="dialog"][data-slot]')) return;
      setPopup(null);
      setActiveWord(null);
      returnFocus.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [popup]);

  // Position the popup after it renders: below the tapped word when there is
  // room, flipped above it otherwise, and always clamped inside the viewport.
  const [popupPos, setPopupPos] = useState(null);
  useLayoutEffect(() => {
    if (!popup || !popupRef.current) { setPopupPos(null); return; }
    const { width, height } = popupRef.current.getBoundingClientRect();
    const margin = 8;
    const x = Math.max(margin, Math.min(popup.anchor.left, window.innerWidth - width - margin));
    let y = popup.anchor.bottom + margin;
    if (y + height > window.innerHeight - margin) y = popup.anchor.top - height - margin;
    y = Math.max(margin, Math.min(y, window.innerHeight - height - margin));
    setPopupPos({ x, y });
  }, [popup, showRomaji]);

  const filteredPassages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PASSAGES.map((p, i) => ({ p, i, topic: passageTopics()[i] })).filter(({ p, topic }) =>
      (!levelFilter || passageLevel(p) === levelFilter) &&
      (!topicFilter || topic.id === topicFilter) &&
      (!lengthFilter || lengthOf(p).id === lengthFilter) &&
      (!q || p.title.toLowerCase().includes(q) || p.text.toLowerCase().includes(q)));
  }, [levelFilter, topicFilter, lengthFilter, query]);

  const paragraphs = useMemo(
    () => (selectedIdx === null ? [] : buildParagraphs(PASSAGES[selectedIdx].text)),
    [selectedIdx]
  );

  // ── Browse view ───────────────────────────────────────────────
  if (selectedIdx === null) {
    const hasFilters = levelFilter || topicFilter || lengthFilter || query;
    const reset = () => setParam({ level: '', topic: '', length: '', q: '' }, { replace: true });
    const withAll = (label, items) => [{ value: '', label }, ...items];
    return (
      <div className="max-w-[1200px] mx-auto px-5 py-8">
        <h1 className="text-3xl font-serif font-normal mb-1">
          Reading <em className="text-primary-ink not-italic font-medium">Passages</em>
        </h1>
        <p className="text-base text-muted-foreground mb-6">
          Tap any underlined word for its meaning. Turn on translation, grammar codes or audio as you need them.{' '}
          <button className="underline underline-offset-4 cursor-pointer" onClick={() => showPage('reading')}>
            New to reading Thai?
          </button>
        </p>

        <div className="rounded-lg border border-border bg-card p-4 mb-6 space-y-4">
          <label className="relative block">
            <span className="sr-only">Search passages</span>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={e => setParam({ q: e.target.value }, { replace: true })}
              placeholder="Search titles and text, in Thai or English"
              className="w-full h-12 rounded-md border border-input bg-background pl-10 pr-3 text-base"
            />
          </label>
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <OptionGroup label="Level" value={levelFilter} onChange={v => setParam({ level: v }, { replace: true })}
              options={withAll('Any', LEVELS.map(l => ({ value: l, label: l[0].toUpperCase() + l.slice(1) })))} />
            <OptionGroup label="Length" value={lengthFilter} onChange={v => setParam({ length: v }, { replace: true })}
              options={withAll('Any', LENGTHS.map(l => ({ value: l.id, label: l.label })))} />
            <OptionGroup label="Topic" value={topicFilter} onChange={v => setParam({ topic: v }, { replace: true })}
              options={withAll('Any', TOPIC_GROUPS.filter(g => passageTopics().includes(g)).map(g => ({ value: g.id, label: g.label })))} />
          </div>
        </div>

        <p className="flex flex-wrap items-center gap-3 text-base mb-4" role="status">
          {filteredPassages.length} of {PASSAGES.length} passages
          {hasFilters && <Button variant="outline" onClick={reset}>Clear filters</Button>}
        </p>

        {filteredPassages.length === 0 && (
          <p className="rounded-lg border border-border p-8 text-center text-base">
            Nothing matches these filters. Try a shorter search word, or clear one of the filters.
          </p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPassages.map(({ p, i, topic }) => (
            <PassageCard key={p.title} passage={p} idx={i} topic={topic} onSelect={selectPassage} />
          ))}
        </div>
      </div>
    );
  }

  // ── Reading view ──────────────────────────────────────────────
  const passage      = PASSAGES[selectedIdx];
  const difficulty   = passageLevel(passage);
  const { thai, en } = parseTitle(passage.title);
  const translations = PASSAGE_TRANSLATIONS[passage.title];

  return (
    <div
      className="max-w-[1200px] mx-auto px-5 py-8 overflow-x-hidden"
      onClick={(e) => { if (popup && !e.target.closest('[data-word]') && !e.target.closest('[role="dialog"]')) closePopup(); }}
    >
      {/* Back + header */}
      <div className="flex items-start gap-4 mb-1">
        <button
          onClick={goBack}
          className="mt-1 shrink-0 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors bg-transparent border-none cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Passages
        </button>
        <div className="min-w-0">
          <h1 className="text-3xl font-serif font-normal leading-tight">{en}</h1>
          <div className="font-thai-display text-lg text-muted-foreground leading-snug mt-0.5">{thai}</div>
        </div>
      </div>
      <Separator className="mb-5" />

      {/* Toolbar */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <DifficultyBadge level={difficulty} className="mr-1" />
        {!speaking ? (
          <Button variant="outline" className="min-h-10" onClick={handleSpeak}><Volume2 aria-hidden /> Read aloud</Button>
        ) : (
          <>
            <Button className="min-h-10" onClick={paused ? resumeSpeech : pauseSpeech}>
              {paused ? <Play aria-hidden /> : <Pause aria-hidden />}{paused ? 'Resume' : 'Pause'}
            </Button>
            <Button variant="outline" className="min-h-10" onClick={stopSpeech}><Square aria-hidden /> Stop</Button>
            <Button variant="outline" className="min-h-10" onClick={resetSpeech}><RotateCcw aria-hidden /> Restart</Button>
          </>
        )}
        <button type="button" className="chip" aria-pressed={repeat} onClick={toggleRepeat}>
          {repeat ? <Check className="size-4" aria-hidden /> : <Repeat className="size-4" aria-hidden />} Repeat
        </button>
        <label className="inline-flex items-center gap-2 text-sm">
          Speed
          <select value={rate} onChange={e => changeRate(Number(e.target.value))} className="h-10 rounded-md border border-input bg-card px-2 text-sm">
            {RATES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </label>
        {translations && (
          <button type="button" className="chip" aria-pressed={showTranslation} onClick={() => setShowTranslation(v => !v)}>
            {showTranslation ? <Check className="size-4" aria-hidden /> : <Languages className="size-4" aria-hidden />} Translation
          </button>
        )}
        <button type="button" className="chip" aria-pressed={showGrammar} onClick={() => setShowGrammar(v => !v)}>
          {showGrammar ? <Check className="size-4" aria-hidden /> : <BookType className="size-4" aria-hidden />} Grammar
        </button>
        <PassageFontControl scale={fontScale} setScale={setFontScale} />
      </div>
      {audioError && (
        <p role="alert" className="rounded-lg border-l-4 border-rose-600 bg-muted p-3 mb-4 text-sm">
          This device couldn’t play Thai audio. Check that a Thai voice is installed in your system’s speech settings, then{' '}
          <button className="underline underline-offset-4 font-semibold cursor-pointer" onClick={handleSpeak}>try again</button>.
          The full text and translation are below.
        </p>
      )}

      {showGrammar && <GrammarLegend />}

      {/* Passage text */}
      <div className="mb-8 rounded-lg border border-border bg-card">
        <div
          className="p-5 md:p-8 max-w-[75ch] text-foreground [overflow-wrap:break-word] [word-break:break-word] min-w-0"
          style={{ fontSize: `${fontScale}rem` }}
        >
          <PassageText
            paragraphs={paragraphs}
            onWordClick={handleWordClick}
            activeWord={activeWord}
            spokenRange={spokenRange}
            translations={translations}
            showTranslation={showTranslation}
            table={passage.table}
            showGrammar={showGrammar}
          />
        </div>
      </div>

      {/* Discussion questions */}
      {passage.questions.length > 0 && (
      <div className="border-t border-border pt-5 mb-8">
        <div className="text-lg font-serif text-foreground mb-2">
          Discussion questions
        </div>
        {passage.questions.map((q, i) => (
          <div
            key={i}
            className={`flex gap-3 py-2 text-base text-foreground leading-relaxed ${i < passage.questions.length - 1 ? 'border-b border-border' : ''}`}
          >
            <span className="font-serif italic text-primary-ink shrink-0 text-base leading-relaxed">{i + 1}.</span>
            <span>{q}</span>
          </div>
        ))}
      </div>
      )}

      {/* Prev / Next navigation */}
      <div className="flex justify-between gap-3 border-t border-border pt-5">
        {selectedIdx > 0 ? (
          <button
            onClick={() => selectPassage(selectedIdx - 1)}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors bg-transparent border-none cursor-pointer group"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span>
              <span className="block text-sm text-muted-foreground">Previous</span>
              <span className="block">{parseTitle(PASSAGES[selectedIdx - 1].title).en}</span>
            </span>
          </button>
        ) : <div />}

        {selectedIdx < PASSAGES.length - 1 ? (
          <button
            onClick={() => selectPassage(selectedIdx + 1)}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors bg-transparent border-none cursor-pointer text-right group ml-auto"
          >
            <span>
              <span className="block text-sm text-muted-foreground">Next</span>
              <span className="block">{parseTitle(PASSAGES[selectedIdx + 1].title).en}</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M6 3L11 8L6 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        ) : <div />}
      </div>

      {/* Word popup — portaled to <body> so ancestor transforms can't break
          its fixed positioning, and hidden until measured/clamped. */}
      {popup && createPortal(
        <div
          ref={popupRef}
          role="dialog"
          aria-label={`Meaning of ${popup.word.thai}`}
          className="fixed z-40 bg-zinc-900 text-zinc-50 border border-zinc-600 shadow-lg rounded-lg p-3 text-base max-w-[min(18rem,calc(100vw-1rem))]"
          style={{
            left: popupPos?.x ?? 0,
            top: popupPos?.y ?? 0,
            visibility: popupPos ? 'visible' : 'hidden',
          }}
        >
          <strong lang="th" className="block text-lg">{popup.word.thai}</strong>
          {showRomaji && <em className="block text-sm text-zinc-300">{popup.word.rom}</em>}
          <span className="block" role="status">{popup.word.en}</span>
          <span className="flex items-center gap-1 mt-2">
            <SpeakButton key={popup.word.thai} text={popup.word.thai} onDark size="sm" />
            <AddToList word={popup.word.thai} onDark withLabel />
          </span>
        </div>,
        document.body
      )}
    </div>
  );
}
