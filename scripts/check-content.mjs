// Content sanity checks. Run: node scripts/check-content.mjs
import { allVocab, topics } from '../src/data/vocab.js';
import { TOPIC_GROUPS } from '../src/data/topicLabels.js';
import { PASSAGES, PASSAGE_DIFFICULTY } from '../src/data/passages.js';
import { readContentCounts } from './contentCountsPlugin.mjs';

const problems = [];
const labelled = TOPIC_GROUPS.flatMap(g => Object.keys(g.topics));
Object.keys(topics).filter(t => !labelled.includes(t)).forEach(t => problems.push(`Topic "${t}" has no English label in topicLabels.js`));
labelled.filter(t => !topics[t]).forEach(t => problems.push(`topicLabels.js has unknown topic "${t}"`));
if (new Set(labelled).size !== labelled.length) problems.push('A topic appears in two groups');
allVocab.filter(w => !topics[w.topic]).forEach(w => problems.push(`Word ${w.id} uses unknown topic "${w.topic}"`));
const titles = new Set(PASSAGES.map(p => p.title));
Object.keys(PASSAGE_DIFFICULTY).filter(t => !titles.has(t)).forEach(t => problems.push(`Level set for a missing passage: ${t}`));

const noLevel = PASSAGES.filter(p => !PASSAGE_DIFFICULTY[p.title]);
console.log(await readContentCounts(process.cwd()));
if (noLevel.length) console.log(`Note: ${noLevel.length} passages have no level and default to intermediate:\n  ${noLevel.map(p => p.title).join('\n  ')}`);
if (problems.length) { console.error(`\n${problems.length} problem(s):\n  ${problems.join('\n  ')}`); process.exit(1); }
console.log('Content OK');
