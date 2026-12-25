import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { allVocab } from '../data/vocab.js';
import { topicEn } from '../data/topicLabels.js';
import { SECTIONS, STUDY_HUBS } from '../data/studyHubs.js';
import { COUNTS, fmt } from '@/lib/contentCounts.js';
import { readRaw, useStorageFailing, useStored, writeRaw } from '@/lib/storage.js';
import { queueXP, reportUnknownBonus } from '@/lib/saves.js';
import { dueWords, fetchProgress, studiedWords } from '@/lib/vocabProgress.js';
import SpeakButton from '@/components/SpeakButton.jsx';
import ContinueCard from '@/components/ContinueCard.jsx';
import SuggestedNext from '@/components/SuggestedNext.jsx';
import WeeklyGoal from '@/components/WeeklyGoal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useRomaji } from '../context/RomajiContext.jsx';
import { bonusInDoubt, submitDailyChallenge, getDailyChallenge } from '../lib/progress.js';
import { supabase } from '../lib/supabase.js';
import { XP_VALUES, getLevel } from '../lib/gamification.js';
import Leaderboard from '../components/Leaderboard.jsx';

const DAILY_PROMPTS = [
  { topic: 'At a Thai temple',        prompt: 'You\'re visiting a famous temple with a friend. Describe what you see or do — using both words in one Thai sentence.' },
  { topic: 'Family gathering',        prompt: 'It\'s Songkran and your family is together. Use both words to describe the scene or a moment.' },
  { topic: 'At the market',           prompt: 'You\'re shopping at a weekend market in Bangkok. Write a sentence that uses both words naturally.' },
  { topic: 'A phone call home',       prompt: 'You\'re calling a Thai friend to catch up. Use both words in something you might actually say.' },
  { topic: 'Telling a short story',   prompt: 'Something unexpected happened today. Write one sentence that tells part of the story — using both words.' },
  { topic: 'Describing your day',     prompt: 'It\'s evening and you\'re reflecting on the day. Use both words in a single sentence about what happened.' },
  { topic: 'At a Thai restaurant',    prompt: 'You\'re ordering food or talking with the staff. Use both words somewhere in what you say.' },
  { topic: 'Making plans',            prompt: 'You\'re making plans with a Thai friend for the weekend. Use both words in one sentence.' },
  { topic: 'Giving advice',           prompt: 'A friend is going through something difficult. Write a piece of advice using both words.' },
  { topic: 'On public transport',     prompt: 'You\'re on the BTS skytrain or a bus. Write a sentence about your journey using both words.' },
  { topic: 'At work or school',       prompt: 'Something happened at work or school today. Use both words to describe it in one Thai sentence.' },
  { topic: 'Talking about the news',  prompt: 'You heard something interesting on the news. Use both words to react to or summarise it.' },
  { topic: 'Loy Krathong night',      prompt: 'You\'re by the river watching krathong float away. Write a sentence using both words.' },
  { topic: 'Visiting a friend',       prompt: 'You just arrived at a friend\'s house. Use both words in something you say or observe.' },
  { topic: 'A dream you had',         prompt: 'You had a strange dream last night. Use both words to describe part of it in Thai.' },
  { topic: 'Asking for help',         prompt: 'You need someone\'s help with something. Write a polite request using both words.' },
  { topic: 'Describing a place',      prompt: 'Think of a place you\'ve been — or want to go. Use both words to describe it in one sentence.' },
  { topic: 'An unexpected event',     prompt: 'Something surprised you today. Write a sentence that captures the moment using both words.' },
  { topic: 'Talking about the rain',  prompt: 'Thailand\'s monsoon season has arrived. Write a sentence about the weather using both words.' },
  { topic: 'Morning routine',         prompt: 'Describe something from your morning in Thai — fitting both words into a single sentence.' },
];

const DAY = Math.floor(Date.now() / 86_400_000);

function getDailyPair() {
  const n = allVocab.length;
  const w1 = allVocab[DAY % n];
  const w2 = allVocab[(DAY + Math.floor(n * 0.38)) % n];
  return [w1, w2];
}

function getDailyPrompt() {
  return DAILY_PROMPTS[DAY % DAILY_PROMPTS.length];
}

// Drafts are kept in this browser, one per account and one for guests. A guest's
// draft moves to the account that goes on writing it.
const draftKey = (uid) => (uid ? `wotd-challenge:${uid}` : 'wotd-challenge');

function loadSavedSentence(uid) {
  for (const key of uid ? [draftKey(uid), draftKey(null)] : [draftKey(null)]) {
    try {
      const { day, text } = JSON.parse(readRaw(key)) ?? {};
      if (day === DAY && text) return text;
    } catch { /* unreadable: no draft */ }
  }
  return '';
}

function saveSentence(uid, text) {
  writeRaw(draftKey(uid), JSON.stringify({ day: DAY, text }));
  if (uid && readRaw(draftKey(null)) !== null) writeRaw(draftKey(null), null);
}

// ── Word ───────────────────────────────────────────────────────────
function Word({ word }) {
  const { showRomaji } = useRomaji();
  return (
    <div className="flex-1 min-w-0 border-t-2 border-primary pt-3">
      <div className="flex items-start justify-between gap-2">
        <div lang="th" className="font-thai-display text-3xl">{word.thai}</div>
        <SpeakButton text={word.thai} />
      </div>
      {showRomaji && <div className="text-sm italic text-muted-foreground">{word.rom}</div>}
      <div className="text-base">{word.en}</div>
      <div className="text-sm text-muted-foreground">{topicEn(word.topic)}</div>
    </div>
  );
}

// The words change at midnight UTC; say when that is for this learner
const RESET_TIME = new Date((DAY + 1) * 86_400_000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// ── Daily challenge ────────────────────────────────────────────────
function DailyChallenge({ showPage }) {
  const { user } = useAuth();
  const uid = user?.id;
  const storageFailing = useStorageFailing();
  const [word1, word2] = getDailyPair();
  const { topic, prompt } = getDailyPrompt();
  const [sentence, setSentence] = useState(() => loadSavedSentence(uid));
  const [copyState, setCopyState] = useState(null); // null | 'ok' | 'failed'
  const [submission, setSubmission] = useState(null); // today's sentence in the account
  const [status, setStatus] = useState('idle'); // idle | saving | error | conflict

  useEffect(() => {
    if (!uid) return;
    let live = true;
    getDailyChallenge(uid, DAY).then(data => {
      if (!live) return;
      setSubmission(data);
      if (bonusInDoubt(uid, DAY, data)) reportUnknownBonus(uid);
      if (data?.sentence && !loadSavedSentence(uid)) setSentence(data.sentence);
    }).catch(() => {});
    return () => { live = false; };
  }, [uid]);

  const text = sentence.trim();
  const isSaved = !!user && !!submission && submission.sentence === text;

  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(sentence); setCopyState('ok'); }
    catch { setCopyState('failed'); }
    setTimeout(() => setCopyState(null), 3000);
  };

  const handleSubmit = async () => {
    if (!text || !user || status === 'saving') return;
    setStatus('saving');
    let saved = null;
    try {
      saved = await submitDailyChallenge(user.id, { sentence: text, word1Thai: word1.thai, word2Thai: word2.thai, day: DAY, known: submission });
    } catch { /* shown as an error below */ }
    if (saved) setSubmission(saved.data);
    if (saved?.bonusUnknown) reportUnknownBonus(user.id);
    if (saved?.isNew) queueXP(user.id, XP_VALUES.DAILY_CHALLENGE);
    setStatus(!saved ? 'error' : saved.conflict ? 'conflict' : 'idle');
  };

  const state = !text ? null
    : status === 'error' ? 'We couldn’t confirm that this was saved. Check your connection and try again. Your draft is still here.'
    : status === 'conflict' ? <>Not saved: a different sentence is already saved for today: “<span lang="th">{submission.sentence}</span>”. Choose “Save changes” to replace it with this one.</>
    : isSaved ? '✓ Saved to your account. Find it later on your Dashboard.'
    : user ? (submission ? 'Changed since you last saved.' : 'Draft. Not saved to your account yet.')
    : storageFailing ? 'Draft. This browser can’t keep it, so copy it before you leave.'
    : `Draft, kept only in this browser until ${RESET_TIME}.`;

  return (
    <section aria-labelledby="daily-heading" className="rounded-lg border border-border bg-secondary p-5 md:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 mb-1">
        <h2 id="daily-heading" className="text-2xl font-serif">Daily Challenge</h2>
        <span className="text-sm text-muted-foreground">New words at {RESET_TIME}</span>
      </div>
      <p className="text-base mb-5">Write one Thai sentence that uses both words.</p>
      <div className="flex flex-col sm:flex-row gap-5 mb-6">
        <Word word={word1} />
        <Word word={word2} />
      </div>
      <p className="text-base mb-4"><strong>{topic}.</strong> {prompt}</p>
      <label className="block">
        <span className="text-sm font-semibold">Your sentence</span>
        <textarea
          lang="th" value={sentence} rows={3} maxLength={500}
          onChange={e => { setSentence(e.target.value); setStatus('idle'); saveSentence(uid, e.target.value); }}
          className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2.5 text-lg"
        />
      </label>
      <p role="status" className="text-sm min-h-6 mt-1 mb-3">{state}</p>
      <div className="flex flex-wrap items-center gap-2">
        {user && <Button size="lg" className="min-h-11" onClick={handleSubmit} disabled={!text || isSaved || status === 'saving'}>{status === 'saving' ? 'Saving…' : submission ? 'Save changes' : 'Save sentence'}</Button>}
        {user === null && text && <Button size="lg" className="min-h-11" onClick={() => showPage('login')}>Log in to save</Button>}
        <Button size="lg" variant="outline" className="min-h-11" onClick={handleCopy} disabled={!text}>
          {copyState === 'ok' ? 'Copied' : copyState === 'failed' ? 'Couldn’t copy' : 'Copy'}
        </Button>
      </div>
      <details className="mt-5">
        <summary className="cursor-pointer text-base py-1">See each word in an example sentence</summary>
        {[word1, word2].map(w => (
          <div key={w.id} className="border-l-2 border-primary pl-3 mt-3">
            {w.ex
              ? <p lang="th" className="text-lg">{w.ex}</p>
              : <p className="text-base text-muted-foreground">There’s no example for <span lang="th">{w.thai}</span> yet.</p>}
          </div>
        ))}
      </details>
      <p className="text-sm text-muted-foreground mt-4">
        Sentences aren’t checked or corrected here. Copy yours to a teacher or a Thai-speaking friend for feedback.
      </p>
    </section>
  );
}

// ── Account summary (signed-in learners) ───────────────────────────
function AccountSummary({ showPage }) {
  const { user } = useAuth();
  const [data, setData] = useState(null); // null = loading, 'error', or numbers
  const [attempt, setAttempt] = useState(0);
  const [hideStreak] = useStored('thai-study-hide-streak', false);
  const uid = user?.id;

  useEffect(() => {
    if (!uid) return;
    let live = true;
    const today = new Date().toISOString().slice(0, 10);
    Promise.all([
      supabase.from('profiles').select('display_name, streak_count, total_xp, daily_goal').eq('id', uid).single(),
      fetchProgress(uid, 'id, word_id, thai_word, mastery_level, last_seen_at'),
      supabase.from('study_sessions').select('words_studied').eq('user_id', uid).gte('created_at', today),
    ]).then(([p, rows, t]) => {
      if (!live) return;
      if (p.error || t.error) { setData('error'); return; }
      setData({
        name: p.data.display_name?.split(' ')[0],
        streak: p.data.streak_count ?? 0,
        xp: p.data.total_xp ?? 0,
        goal: p.data.daily_goal ?? 10,
        studied: studiedWords(rows).length,
        due: dueWords(rows).length,
        today: t.data.reduce((n, r) => n + (r.words_studied || 0), 0),
      });
    }).catch(() => { if (live) setData('error'); });
    return () => { live = false; };
  }, [uid, attempt]);

  return (
    <section aria-label="Your progress" className="w-full md:w-[320px] shrink-0 rounded-lg border border-border bg-card p-5 min-h-[17rem]">
      {data === null && <p role="status" className="text-base text-muted-foreground">Loading your progress…</p>}
      {data === 'error' && (
        <div role="alert">
          <p className="text-base mb-3">Your progress couldn’t be loaded. Nothing has been lost.</p>
          <Button variant="outline" onClick={() => { setData(null); setAttempt(n => n + 1); }}>Try again</Button>
        </div>
      )}
      {data && data !== 'error' && (
        <>
          <h2 className="text-xl font-serif mb-3">{data.name ? `Welcome back, ${data.name}` : 'Welcome back'}</h2>
          <dl className="text-base">
            {[
              ['Due for review', data.due.toLocaleString('en-US')],
              ['Words today', `${data.today} of ${data.goal}`],
              ['Words studied', `${data.studied.toLocaleString('en-US')} of ${fmt(COUNTS.words)}`],
              ...(hideStreak ? [] : [['Day streak', data.streak]]),
              ['Level', `${getLevel(data.xp).level} · ${data.xp.toLocaleString('en-US')} XP`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-border py-1.5"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2 mt-4">
            {data.due > 0 && <Button variant="outline" onClick={() => showPage('review')}>Review due words</Button>}
            <Button variant="ghost" onClick={() => showPage('dashboard')}>Dashboard</Button>
          </div>
        </>
      )}
    </section>
  );
}

// ── Hero illustration ──────────────────────────────────────────────
function HeroIllustration() {
  return (
    <div className="relative shrink-0 select-none flex flex-col items-center" aria-hidden="true">
      <img
        src={`${import.meta.env.BASE_URL}hero-illustration.png`}
        alt=""
        width="380"
        height="380"
        className="animate-hero-float w-[300px] md:w-[420px] drop-shadow-xl"
        draggable="false"
      />
      <div className="animate-hero-shadow -mt-4 w-48 h-4 rounded-full bg-foreground/20 blur-md" />
    </div>
  );
}

// ── Feature icons ──────────────────────────────────────────────────
function IcoCards() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <rect x="9" y="13" width="26" height="19" rx="4" fill="#e2e8f0"/>
      <rect x="5" y="9"  width="26" height="19" rx="4" fill="white" stroke="#cbd5e1" strokeWidth="1.5"/>
      <line x1="10" y1="16" x2="26" y2="16" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round"/>
      <line x1="10" y1="21" x2="22" y2="21" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  );
}
function IcoPassages() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <rect x="5" y="5" width="32" height="32" rx="5" fill="white" stroke="#e2e8f0" strokeWidth="1.5"/>
      <line x1="10" y1="14" x2="32" y2="14" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="10" y1="19" x2="32" y2="19" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="10" y1="24" x2="30" y2="24" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="10" y1="29" x2="25" y2="29" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  );
}
function IcoRush() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <rect x="4" y="8" width="28" height="28" rx="6" fill="#dcfce7" stroke="#86efac" strokeWidth="1.5"/>
      <text x="18" y="28" textAnchor="middle" fontSize="16" fontFamily="'Sarabun',sans-serif" fill="#15803d">ก</text>
      <circle cx="32" cy="10" r="6" fill="#fbbf24"/>
      <path d="M30 10 L32 8 L34 10 L32 13 Z" fill="white"/>
    </svg>
  );
}
function IcoQuiz() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <circle cx="21" cy="21" r="15" fill="#fef9c3" stroke="#fde047" strokeWidth="1.5"/>
      <text x="21" y="28" textAnchor="middle" fontSize="20" fontFamily="serif" fill="#a16207" fontWeight="500">?</text>
    </svg>
  );
}
function IcoMonths() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <rect x="4" y="8"  width="34" height="28" rx="4" fill="white" stroke="#e2e8f0" strokeWidth="1.5"/>
      <rect x="4" y="8"  width="34" height="10" rx="4" fill="#fbbf24"/>
      <rect x="4" y="16" width="34" height="2"  fill="#fbbf24"/>
      {[13,21,29].map(cx => <circle key={cx} cx={cx} cy="24" r="2" fill="#cbd5e1"/>)}
      {[13,21,29].map(cx => <circle key={cx} cx={cx} cy="30" r="2" fill="#cbd5e1"/>)}
    </svg>
  );
}
function IcoScramble() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <rect x="4" y="8" width="10" height="12" rx="3" fill="#fde68a" stroke="#fbbf24" strokeWidth="1.2"/>
      <rect x="16" y="14" width="10" height="12" rx="3" fill="#bfdbfe" stroke="#60a5fa" strokeWidth="1.2"/>
      <rect x="28" y="8" width="10" height="12" rx="3" fill="#bbf7d0" stroke="#4ade80" strokeWidth="1.2"/>
      <text x="9" y="18" textAnchor="middle" fontSize="9" fontFamily="'Sarabun',sans-serif" fill="#92400e">ก</text>
      <text x="21" y="24" textAnchor="middle" fontSize="9" fontFamily="'Sarabun',sans-serif" fill="#1e40af">ไป</text>
      <text x="33" y="18" textAnchor="middle" fontSize="9" fontFamily="'Sarabun',sans-serif" fill="#14532d">วัด</text>
      <path d="M8 28 L34 28" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="3 2"/>
    </svg>
  );
}
function IcoClassifierDrop() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <rect x="6" y="7" width="30" height="18" rx="4" fill="#fef3c7" stroke="#fbbf24" strokeWidth="1.4"/>
      <text x="21" y="21" textAnchor="middle" fontSize="13" fontFamily="'Sarabun',sans-serif" fill="#92400e">หนังสือ</text>
      <path d="M21 28 L21 35" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round"/>
      <path d="M15 32 L21 38 L27 32" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="13" y="35" width="7" height="5" rx="1.5" fill="#bbf7d0" stroke="#4ade80" strokeWidth="1"/>
      <rect x="22" y="35" width="7" height="5" rx="1.5" fill="#fecaca" stroke="#f87171" strokeWidth="1"/>
    </svg>
  );
}
function IcoMistakeHunter() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
      <circle cx="21" cy="21" r="15" fill="#fef2f2" stroke="#fca5a5" strokeWidth="1.4"/>
      <path d="M13 14 L29 28M29 14 L13 28" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round"/>
      <circle cx="21" cy="21" r="4" fill="white" stroke="#ef4444" strokeWidth="1.4"/>
      <circle cx="21" cy="21" r="1.5" fill="#ef4444"/>
    </svg>
  );
}

const ICONS = {
  cards: IcoCards, quiz: IcoQuiz, scramble: IcoScramble, 'classifier-drop': IcoClassifierDrop, 'mistake-hunter': IcoMistakeHunter,
  passages: IcoPassages, rush: IcoRush, months: IcoMonths,
};
// Highlights per hub; the hub page lists everything
const HIGHLIGHTS = { words: ['cards', 'quiz'], sentences: ['scramble', 'mistake-hunter', 'classifier-drop'], script: ['passages', 'rush', 'months'] };

function Explore({ showPage }) {
  const link = 'text-left cursor-pointer hover:underline underline-offset-4';
  return (
    <section aria-labelledby="explore-heading">
      <h2 id="explore-heading" className="text-2xl font-serif mb-1">What’s inside</h2>
      <p className="text-base text-muted-foreground mb-6">
        {fmt(COUNTS.words)} words, {COUNTS.grammar} grammar patterns and {COUNTS.passages} reading passages, all open to guests.
      </p>
      <div className="grid gap-10 md:grid-cols-3">
        {STUDY_HUBS.filter(h => HIGHLIGHTS[h.id]).map(h => (
          <div key={h.id}>
            <h3 className="text-lg font-serif border-b-2 border-primary pb-2 mb-1">
              <button type="button" className={link} onClick={() => showPage(h.id)}>{h.label}</button>
            </h3>
            <ul>
              {HIGHLIGHTS[h.id].map(id => {
                const tool = h.tools.find(t => t.page === id);
                const Ico = ICONS[id];
                return (
                  <li key={id}>
                    <button type="button" onClick={() => showPage(id)} className="w-full flex items-center gap-3 text-left py-3 px-2 -mx-2 rounded-md hover:bg-accent cursor-pointer">
                      <span className="shrink-0" aria-hidden><Ico /></span>
                      <span><span className="block text-base font-semibold">{tool.name}</span><span className="block text-sm text-muted-foreground">{tool.desc}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="grid gap-10 md:grid-cols-2 mt-10">
        {['reference', 'culture'].map(id => (
          <div key={id} className="flex items-center gap-5">
            <img src={`${import.meta.env.BASE_URL}idioms/${id === 'culture' ? 'frog-shell' : 'ginger-galangal'}.png`} alt="" loading="lazy" className="size-28 rounded-lg object-cover object-top shrink-0" />
            <div>
              <h3 className="text-lg font-serif"><button type="button" className={link} onClick={() => showPage(id)}>{SECTIONS[id].label}</button></h3>
              <p className="text-base text-muted-foreground">{SECTIONS[id].intro}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function HomePage({ showPage }) {
  const { user } = useAuth(); // undefined = checking, null = guest
  const textLink = 'underline underline-offset-4 cursor-pointer py-1';

  return (
    <div className="relative max-w-[1100px] mx-auto px-5 pt-12 pb-16">
      <div className="pointer-events-none absolute inset-x-0 -top-8 h-[520px] -z-10 hero-glow" />

      <div className="flex flex-col md:flex-row md:items-center gap-10 mb-16">
        <div className="flex-1 min-w-0">
          <h1 className="text-5xl md:text-6xl font-serif font-normal mb-5 leading-tight">
            Learn Thai,<br />
            <em className="text-primary-ink not-italic font-medium">word by word.</em>
          </h1>
          <p className="text-lg text-muted-foreground mb-7 max-w-[34ch]">
            {user ? 'Carry on where you stopped.' : 'Flashcards, exercises and real reading passages. Free, and open without an account.'}
          </p>
          {user !== undefined && (
            <>
              <ContinueCard showPage={showPage} fallback={user
                ? <Button size="lg" className="min-h-12 text-base" onClick={() => showPage('cards')}>Start with flashcards</Button>
                : <Button size="lg" className="min-h-12 text-base" onClick={() => showPage('signup')}>Create a free account</Button>} />
              <p className="text-base mt-5 flex flex-wrap gap-x-4">
                {user === null && <button type="button" className={textLink} onClick={() => showPage('login')}>Log in</button>}
                <button type="button" className={textLink} onClick={() => showPage('pathways')}>Find a starting point</button>
                <button type="button" className={textLink} onClick={() => showPage('study')}>Browse exercises</button>
              </p>
            </>
          )}
        </div>
        {user ? <AccountSummary key={user.id} showPage={showPage} /> : <div className="hidden md:flex justify-center"><HeroIllustration /></div>}
      </div>

      <div className="grid gap-12 md:grid-cols-2 mb-16">
        <SuggestedNext showPage={showPage} />
        <WeeklyGoal />
      </div>
      <div className="mb-16"><DailyChallenge key={user?.id ?? 'guest'} showPage={showPage} /></div>
      <div className="mb-16"><Explore showPage={showPage} /></div>
      <div className="max-w-[640px]"><Leaderboard showPage={showPage} /></div>

      <div className="mt-16 border-t border-border pt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-base text-muted-foreground">Created by <span className="text-foreground">Random Noise</span></p>
        <a href="https://ko-fi.com/thaistudy" target="_blank" rel="noopener noreferrer" className="text-base underline underline-offset-4 py-1">Support the site on Ko-fi</a>
      </div>
    </div>
  );
}
