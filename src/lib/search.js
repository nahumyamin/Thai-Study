// Site-wide search: words, grammar, passages, culture and pages.
import { allVocab } from '../data/vocab.js';
import { GRAMMAR_RULES } from '../data/grammar.js';
import { PASSAGES, passageLevel } from '../data/passages.js';
import { ANTHEMS, IDIOMS } from '../data/culture.js';
import { FESTIVALS } from '../data/festivals.js';
import { FOOD } from '../data/food.js';
import { SECTIONS, STUDY_HUBS } from '../data/studyHubs.js';

const strip = (s) => (s || '').replace(/<[^>]*>/g, '');
const norm = (s) => strip(s).toLowerCase();

const PAGES = [
  ...Object.values(SECTIONS).flatMap(sec => [
    { page: sec.id, name: sec.label, where: 'Section', text: sec.intro },
    ...sec.tools.map(t => ({ page: t.page, name: t.name, where: sec.label, text: t.desc })),
  ]),
  ...STUDY_HUBS.flatMap(h => h.tools.map(t => ({ page: t.page, name: t.name, where: h.label, text: t.desc }))),
  { page: 'dashboard', name: 'Dashboard', where: 'Account', text: 'progress streak goal due reviews' },
  { page: 'about', name: 'About', where: 'Thai Study', text: 'guest account support contact' },
];

// title matches rank above matches in the body
const rank = (q, title, body) => {
  const t = norm(title);
  if (t === q) return 4;
  if (t.startsWith(q)) return 3;
  if (t.includes(q)) return 2;
  return norm(body).includes(q) ? 1 : 0;
};

function pick(items, q, limit, titleOf, bodyOf, toResult) {
  const hits = items.map((x, i) => ({ x, i, r: rank(q, titleOf(x), bodyOf(x)) })).filter(h => h.r > 0);
  hits.sort((a, b) => b.r - a.r || a.i - b.i);
  return { total: hits.length, best: hits[0]?.r ?? 0, results: hits.slice(0, limit).map(h => toResult(h.x, h.i)) };
}

// "festivals" should find "festival", and the other way round
const singular = (q) => (/^[a-z]{4,}s$/.test(q) && !q.endsWith('ss') ? q.slice(0, -1) : q);

export function search(query) {
  const q = singular(query.trim().toLowerCase());
  if (!q) return [];
  const culture = [
    ...FESTIVALS.map(f => ({ kind: 'Festival', title: f.name, th: f.thaiName, sub: f.dates, body: `festival ${f.rom} ${f.description} ${f.vocab.map(v => v.thai + v.en).join(' ')}`, page: 'festivals', opts: { item: f.id } })),
    ...FOOD.map(f => ({ kind: 'Food', title: f.name, th: f.thai, sub: f.flavor, body: `food ${f.rom} ${f.description}`, page: 'food', opts: { item: f.id } })),
    ...IDIOMS.map((d, i) => ({ kind: 'Idiom', title: d.literal, th: d.thai, sub: d.equivalent, body: `idiom ${d.rom} ${d.meaning} ${d.equivalent}`, page: 'idioms', opts: { item: i + 1 } })),
    ...ANTHEMS.map(a => ({ kind: 'Anthem', title: a.title, th: a.thaiTitle, sub: a.subtitle, body: `anthem ${a.romanTitle} ${a.intro}`, page: 'anthems', opts: { item: a.id } })),
  ];
  const uniquePages = PAGES.filter((p, i) => PAGES.findIndex(o => o.page === p.page) === i);

  return [
    { id: 'pages', label: 'Pages', ...pick(uniquePages, q, 5, p => p.name, p => p.text, p => ({ kind: p.where, title: p.name, sub: p.text, page: p.page })) },
    { id: 'words', label: 'Words', all: { page: 'cards', opts: { q: query.trim() } }, ...pick(allVocab, q, 6, w => w.en, w => `${w.thai} ${w.rom}`, w => ({ kind: 'Word', th: w.thai, title: w.en, sub: w.rom, romanized: true, page: 'cards', opts: { q: w.thai } })) },
    { id: 'grammar', label: 'Grammar', ...pick(GRAMMAR_RULES, q, 5, r => r.title, r => `${strip(r.pattern)} ${r.desc}`, r => ({ kind: `Pattern ${r.num}`, title: r.title, page: 'grammar', opts: { item: r.num } })) },
    { id: 'passages', label: 'Passages', all: { page: 'passages', opts: { q: query.trim() } }, ...pick(PASSAGES, q, 5, p => p.title, p => p.text, (p, i) => ({ kind: passageLevel(p), title: p.title, page: 'passages', opts: { p: i + 1 } })) },
    { id: 'culture', label: 'Culture', ...pick(culture, q, 6, c => `${c.title} ${c.th}`, c => c.body, c => c) },
  ].filter(s => s.results.length).sort((a, b) => b.best - a.best);
}

export const SUGGESTIONS = ['festivals', 'coffee', 'tones', 'classifier', 'ผัดไทย', 'polite'];
