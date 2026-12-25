// ─────────────────────────────────────────────────────────────────
// The site map. Three sections (Study, Reference, Culture), each with a landing
// page and a fixed sub-navigation. Study has a second level: its hubs group the
// practice tools. Nav, Footer, breadcrumbs, search and landing pages all read
// from here, so a page has the same name and the same home everywhere.
// ─────────────────────────────────────────────────────────────────
import { COUNTS } from '../lib/contentCounts.js';

export const STUDY_HUBS = [
  {
    id: 'words',
    label: 'Vocabulary',
    title: 'Vocabulary',
    accent: 'Practice',
    intro:
      'Grow and retain your Thai word bank. Flip through flashcards to meet new words, ' +
      'test recall with quizzes, then let spaced review and sentence-based fill-ins move ' +
      'them into long-term memory.',
    tools: [
      { page: 'cards',  emoji: '🃏', name: 'Flashcards',     desc: 'Flip through words by topic and star the ones to drill.' },
      { page: 'quiz',   emoji: '📝', name: 'Quiz',           desc: 'Test recall with multiple-choice, typed, or listening modes.' },
      { page: 'review', emoji: '🔁', name: 'Spaced Review',  desc: 'Drill the words that are due today on a memory-friendly schedule.', note: 'Account needed' },
      { page: 'cloze',  emoji: '✏️', name: 'Fill the Blank', desc: 'Recall each word inside a real example sentence.' },
    ],
  },
  {
    id: 'sentences',
    label: 'Grammar',
    title: 'Grammar',
    accent: 'Practice',
    intro:
      'Practice building correct Thai sentences. Reorder scrambled words, hunt down hidden ' +
      'grammar mistakes, and match nouns with their classifiers to internalise how Thai fits together.',
    tools: [
      { page: 'scramble',        emoji: '🔀', name: 'Word Scramble',   desc: 'Reorder scrambled words into the correct sentence.' },
      { page: 'mistake-hunter',  emoji: '🔍', name: 'Mistake Hunter',  desc: 'Spot the single grammar error in each sentence.' },
      { page: 'classifier-drop', emoji: '🎯', name: 'Classifier Drop', desc: 'Pick the right classifier for each noun, with the rule explained. No timer.' },
    ],
  },
  {
    id: 'script',
    label: 'Reading & Script',
    title: 'Reading & Script',
    accent: '',
    intro:
      'Build the literacy fundamentals. Drill consonant classes for speed, read graded passages ' +
      'with discussion questions, and master the Thai calendar — the building blocks for reading real Thai.',
    tools: [
      { page: 'rush',      emoji: '⚡', name: 'Class Rush',        desc: "Sort consonants by class, against a timer or with no time limit." },
      { page: 'consonant-cards', emoji: '🔠', name: 'Consonant Cards', desc: "Flip cards for each consonant's class, sound, and dead/live final." },
      { page: 'passages', emoji: '📖', name: 'Reading Passages',  desc: 'Read real graded texts with comprehension questions.' },
      { page: 'months',   emoji: '📅', name: 'Months',            desc: 'Learn and quiz the twelve Thai months.' },
      { page: 'fonts',    emoji: '🔤', name: 'Font Recognition',  desc: 'Identify Thai words across five very different typefaces.' },
    ],
  },
  {
    id: 'my-practice',
    label: 'My Practice',
    title: 'My',
    accent: 'Practice',
    intro:
      'Choose a path, keep your own word lists, and go back over what you got wrong. ' +
      'Everything here works without an account and is kept in this browser.',
    tools: [
      { page: 'pathways', emoji: '🧭', name: 'Learning Paths',   desc: 'A suggested order for your goal and level. Skip any step.' },
      { page: 'mistakes', emoji: '📓', name: 'Mistake Notebook', desc: 'Every question you missed, grouped by pattern, with a focused retry.' },
      { page: 'lists',    emoji: '🗂️', name: 'My Lists',         desc: 'Build and name word lists, then practise them.' },
    ],
  },
];

export const SECTIONS = {
  study: {
    id: 'study', label: 'Study', title: 'Study', accent: 'Thai',
    intro: 'Exercises for words, sentences and script. Most take five to ten minutes, and you can stop and resume.',
    tools: STUDY_HUBS.map(h => ({ page: h.id, name: h.label, desc: h.tools.map(t => t.name).join(', ') + '.' })),
  },
  reference: {
    id: 'reference', label: 'Reference', title: 'Reference', accent: '',
    intro: 'Look something up: grammar patterns, sounds and tones, numbers, and how formal to be.',
    tools: [
      { page: 'grammar',       name: 'Grammar',                       desc: `${COUNTS.grammar} patterns in ${COUNTS.grammarCategories} categories, with examples.` },
      { page: 'pronunciation', name: 'Pronunciation',                 desc: 'Tones, vowels, consonant classes and tone pairs.' },
      { page: 'clusters',      name: 'Consonant Clusters',            desc: 'True and false clusters, and how to read them.' },
      { page: 'classifiers',   name: 'Numbers & Classifiers',         desc: 'Counting, Thai numerals and the right classifier for each noun.' },
      { page: 'reading',       name: 'Reading & Writing Strategies',  desc: 'Find word boundaries, read for meaning, and write naturally.' },
      { page: 'register',      name: 'Registers',                     desc: 'The same idea in formal, polite, casual and slang Thai.' },
      { page: 'playbooks',     name: 'Playbooks',                     desc: 'Two methods: building a sentence, and spelling what you can say.' },
    ],
  },
  culture: {
    id: 'culture', label: 'Culture', title: 'Thai', accent: 'Culture',
    intro: 'The calendar, the kitchen, the sayings and the songs, each with vocabulary to take away.',
    tools: [
      { page: 'festivals', name: 'Festivals', desc: 'The Thai year, from Songkran to Loy Krathong.' },
      { page: 'food',      name: 'Food',      desc: 'Dishes by region, and how to order them.' },
      { page: 'idioms',    name: 'Idioms',    desc: 'Illustrated sayings with literal and real meanings.' },
      { page: 'anthems',   name: 'Anthems',   desc: 'The national and royal anthems, line by line.' },
    ],
  },
};

// Pages that belong under another entry in the sub-navigation
const PARENT = { numbers: 'classifiers' };

// 'study' | 'reference' | 'culture' | null for any page slug
export function sectionForPage(pageId) {
  if (SECTIONS[pageId]) return pageId;
  if (hubForPage(pageId)) return 'study';
  const page = PARENT[pageId] ?? pageId;
  return ['reference', 'culture'].find(id => SECTIONS[id].tools.some(t => t.page === page)) ?? null;
}

// The sub-navigation entry to highlight for a page
export const subnavFor = (pageId) => hubForPage(pageId) ?? PARENT[pageId] ?? pageId;

export function breadcrumbFor(pageId) {
  const section = SECTIONS[sectionForPage(pageId)];
  if (!section || section.id === pageId) return null;
  const crumbs = [{ page: section.id, label: section.label }];
  const hub = getHub(hubForPage(pageId));
  if (hub) {
    crumbs.push({ page: hub.id, label: hub.label });
    const tool = hub.tools.find(t => t.page === pageId);
    if (tool) crumbs.push({ page: pageId, label: tool.name });
  } else {
    crumbs.push({ page: pageId, label: pageName(pageId) });
  }
  return crumbs;
}

export function pageName(pageId) {
  if (pageId === 'numbers') return 'Numbers';
  const all = [...STUDY_HUBS.flatMap(h => [{ page: h.id, name: h.label }, ...h.tools]), ...Object.values(SECTIONS).flatMap(s => [{ page: s.id, name: s.label }, ...s.tools])];
  return all.find(t => t.page === pageId)?.name ?? pageId;
}

export const STUDY_HUB_IDS = STUDY_HUBS.map(h => h.id);

// Returns the hub id for a given page — the hub itself, or the hub that
// owns the given tool page. Null if the page isn't part of a study hub.
export function hubForPage(pageId) {
  if (STUDY_HUB_IDS.includes(pageId)) return pageId;
  const parent = STUDY_HUBS.find(h => h.tools.some(t => t.page === pageId));
  return parent ? parent.id : null;
}

export function getHub(hubId) {
  return STUDY_HUBS.find(h => h.id === hubId) ?? null;
}
