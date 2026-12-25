// ─────────────────────────────────────────────────────────────────
// Single source of truth for "how much content is there".
// Counts are read from the data modules at build/dev time and exposed as
// `virtual:content-counts`, so no page hardcodes a number and pages that only
// need a count don't have to bundle the whole passages file.
// index.html can use {{words}}, {{topics}}, {{grammar}} and {{passages}}.
// ─────────────────────────────────────────────────────────────────
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ID = 'virtual:content-counts';
const RESOLVED = '\0' + ID;

const tally = (list, key) =>
  list.reduce((acc, item) => { const k = key(item); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});

export async function readContentCounts(root) {
  const load = (file) => import(`${pathToFileURL(path.join(root, 'src/data', file)).href}?t=${Date.now()}`);
  const [vocab, grammar, passages, classifiers, mistakes, scramble] = await Promise.all([
    load('vocab.js'), load('grammar.js'), load('passages.js'),
    load('classifierDrop.js'), load('mistakeHunter.js'), load('scramble.js'),
  ]);
  return {
    words: vocab.allVocab.length,
    topics: Object.keys(vocab.topics).length,
    wordsWithExample: vocab.allVocab.filter(w => w.ex && w.ex.includes(w.thai)).length,
    grammar: grammar.GRAMMAR_RULES.length,
    grammarCategories: grammar.GRAMMAR_CATEGORIES.length,
    passages: passages.PASSAGES.length,
    passagesByLevel: tally(passages.PASSAGES, p => passages.passageLevel(p)),
    classifierQuestions: classifiers.CLASSIFIER_QUESTIONS.length,
    mistakeSentences: mistakes.MISTAKE_SENTENCES.length,
    scrambleSentences: scramble.SCRAMBLE_SENTENCES.length,
  };
}

export default function contentCounts() {
  let root = process.cwd();
  return {
    name: 'thai-study-content-counts',
    configResolved(config) { root = config.root; },
    resolveId(id) { return id === ID ? RESOLVED : null; },
    async load(id) {
      if (id !== RESOLVED) return null;
      const counts = await readContentCounts(root);
      return `export default ${JSON.stringify(counts)};`;
    },
    handleHotUpdate({ file, server }) {
      if (!file.includes('/src/data/')) return;
      const mod = server.moduleGraph.getModuleById(RESOLVED);
      if (mod) server.moduleGraph.invalidateModule(mod);
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        const counts = await readContentCounts(root);
        return html.replace(/\{\{(\w+)\}\}/g, (m, key) =>
          typeof counts[key] === 'number' ? counts[key].toLocaleString('en-US') : m);
      },
    },
  };
}
