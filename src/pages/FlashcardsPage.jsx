import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { allVocab } from '../data/vocab.js';
import { track } from '@/lib/analytics.js';
import FlashCard from '../components/FlashCard.jsx';
import StudyModal from '../components/StudyModal.jsx';
import { Button } from '@/components/ui/button';
import OptionGroup from '@/components/OptionGroup.jsx';
import TopicPicker from '@/components/TopicPicker.jsx';
import GuestNotice from '@/components/GuestNotice.jsx';
import SpeakButton from '@/components/SpeakButton.jsx';
import StarButton from '@/components/StarButton.jsx';
import { shuffle } from '@/lib/random.js';
import { useStored } from '@/lib/storage.js';
import { useCustomLists } from '@/lib/customLists.js';
import { selectionKey, wordsFor } from '@/lib/wordSelection.js';
import { TOPIC_GROUPS, topicEn, topicTh } from '../data/topicLabels.js';

const PAGE_SIZE = 48;

const FONT_OPTIONS = [
  { value: 'default',   label: 'Serif',    fontClass: 'font-thai-display' },
  { value: 'kanit',     label: 'Kanit',    fontClass: 'font-thai-kanit' },
  { value: 'noto-sans', label: 'Loopless', fontClass: 'font-thai-noto-sans' },
  { value: 'sriracha',  label: 'Sriracha', fontClass: 'font-thai-sriracha' },
  { value: 'athiti',    label: 'Athiti',   fontClass: 'font-thai-athiti' },
];

// Topics in the order of the topic picker, so the page reads as chapters
const TOPIC_ORDER = TOPIC_GROUPS.flatMap(g => Object.keys(g.topics));
const BY_TOPIC = TOPIC_ORDER.flatMap(t => allVocab.filter(w => w.topic === t));

export default function FlashcardsPage({ starred, toggleStar, showRomaji = true, showPage }) {
  const { lists } = useCustomLists();
  const [params] = useSearchParams();
  const linked = params.get('q') ?? ''; // from site search
  const [search, setSearch] = useState(linked);
  const [stored, setStored] = useStored(selectionKey('cards'), []);
  // A search link looks through every topic, without losing the saved choice
  const [ignoreStored, setIgnoreStored] = useState(!!linked);
  const selection = useMemo(() => (ignoreStored ? [] : stored), [ignoreStored, stored]);
  const setSelection = (next) => { setIgnoreStored(false); setStored(next); };
  const [layout, setLayout] = useStored('thai-study-cards-layout', 'cards');
  const [thaiFont, setThaiFont] = useStored('thai-study-cards-font', 'default');
  const [shuffled, setShuffled] = useState(null); // null = grouped by topic
  const [study, setStudy] = useState(null); // null | { words, index }
  const [resume, setResume] = useStored('thai-study-cards-resume', null);
  const [page, setPage] = useState({ key: '', count: PAGE_SIZE });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wordsFor(selection, { starred, lists }, shuffled ?? BY_TOPIC).filter(w =>
      !q || w.thai.includes(q) || w.rom.toLowerCase().includes(q) || w.en.toLowerCase().includes(q));
  }, [shuffled, selection, search, starred, lists]);

  // The page length resets whenever the filters change
  const filterKey = `${selection.join()}|${search}|${shuffled ? 's' : 't'}`;
  const visibleCount = page.key === filterKey ? page.count : PAGE_SIZE;
  const visible = filtered.slice(0, visibleCount);

  const sections = useMemo(() => {
    if (shuffled) return [{ topic: null, words: visible }];
    const out = [];
    visible.forEach(w => {
      if (out.at(-1)?.topic !== w.topic) out.push({ topic: w.topic, words: [] });
      out.at(-1).words.push(w);
    });
    return out;
  }, [shuffled, visible]);

  const openStudy = (index = 0) => {
    setStudy({ words: filtered, index });
    track('study_mode_start', { word_count: filtered.length });
  };
  const resumeIndex = resume && resume.key === selection.join() && !shuffled && !search
    ? filtered.findIndex(w => w.id === resume.id) : -1;
  const rememberCard = useCallback((i) => {
    if (study && !shuffled && !search) setResume({ key: selection.join(), id: study.words[i].id });
  }, [study, shuffled, search, selection, setResume]);

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Thai <em className="text-primary-ink not-italic font-medium">Flashcards</em>
      </h1>
      <p className="text-base text-muted-foreground mb-6">
        {filtered.length === allVocab.length
          ? `All ${allVocab.length.toLocaleString('en-US')} words, grouped by topic.`
          : `${filtered.length.toLocaleString('en-US')} of ${allVocab.length.toLocaleString('en-US')} words.`}
      </p>

      <GuestNotice showPage={showPage}>
        Browsing cards and My List works without an account and is kept in this browser. “Know it” and “Still learning” marks are only saved when you’re signed in.
      </GuestNotice>

      <div className="flex flex-wrap gap-2 mb-4">
        <Button size="lg" className="min-h-12 text-base" onClick={() => openStudy(resumeIndex > 0 ? resumeIndex : 0)} disabled={!filtered.length}>
          {resumeIndex > 0 ? `Continue at card ${resumeIndex + 1}` : 'Study these cards'}
        </Button>
        {resumeIndex > 0 && <Button size="lg" variant="outline" className="min-h-12" onClick={() => openStudy(0)}>Start from the first card</Button>}
        <Button size="lg" variant="outline" className="min-h-12" onClick={() => showPage('quiz')}>Quiz</Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 lg:items-start mb-4">
        <TopicPicker selection={selection} onChange={setSelection} starred={starred} wordCount={filtered.length} />
        <label>
          <span className="sr-only">Search words</span>
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search Thai, romanization or English"
            className="w-full h-[4.1rem] rounded-lg border border-input bg-card px-4 text-base"
          />
        </label>
      </div>

      <details className="mb-6">
        <summary className="text-sm font-semibold cursor-pointer py-2">Display options</summary>
        <div className="flex flex-wrap gap-x-8 gap-y-4 pt-2">
          <OptionGroup label="Order" value={shuffled ? 'shuffle' : 'topic'}
            onChange={v => { setShuffled(v === 'shuffle' ? shuffle(allVocab) : null); if (v === 'shuffle') track('flashcard_shuffle'); }}
            options={[{ value: 'topic', label: 'By topic' }, { value: 'shuffle', label: 'Shuffled' }]} />
          <OptionGroup label="Layout" value={layout} onChange={setLayout}
            options={[{ value: 'cards', label: 'Cards' }, { value: 'list', label: 'Compact list' }]} />
          <OptionGroup label="Thai typeface" value={thaiFont} onChange={setThaiFont}
            options={FONT_OPTIONS.map(f => ({ value: f.value, label: <><span lang="th" className={f.fontClass}>ก</span> {f.label}</> }))} />
        </div>
      </details>

      {filtered.length === 0 && (
        <div className="rounded-lg border border-border p-8 text-center">
          <p className="text-base mb-3">No words match{search && ` “${search}”`}.</p>
          <Button variant="outline" onClick={() => { setSearch(''); setSelection([]); }}>Clear search and topics</Button>
        </div>
      )}

      {sections.map(({ topic, words }) => (
        <section key={topic ?? 'all'} className="mb-10">
          {topic && (
            <h2 className="flex items-baseline gap-3 text-xl font-serif mb-3">
              {topicEn(topic)}
              <span lang="th" className="text-base text-muted-foreground font-thai-display">{topicTh(topic)}</span>
            </h2>
          )}
          {layout === 'cards' ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-3">
              {words.map(word => (
                <FlashCard key={word.id + word.topic} word={word} starred={starred.has(word.thai)} onToggleStar={toggleStar}
                  showRomaji={showRomaji} thaiFont={thaiFont} showTopic={!topic} />
              ))}
            </div>
          ) : (
            <ul className="md:columns-2 gap-8">
              {words.map(word => (
                <li key={word.id + word.topic} className="flex items-center gap-2 border-b border-border py-1.5 break-inside-avoid">
                  <StarButton starred={starred.has(word.thai)} word={word.thai} onToggle={() => toggleStar(word.thai)} />
                  <span className="min-w-0 flex-1">
                    <span lang="th" className="text-lg mr-2">{word.thai}</span>
                    {showRomaji && <span className="text-sm italic text-muted-foreground">{word.rom}</span>}
                    <span className="block text-sm">{word.en}</span>
                  </span>
                  <SpeakButton text={word.thai} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {visibleCount < filtered.length && (
        <div className="text-center">
          <Button size="lg" variant="outline" onClick={() => setPage({ key: filterKey, count: visibleCount + PAGE_SIZE })}>
            Show {Math.min(PAGE_SIZE, filtered.length - visibleCount)} more of {(filtered.length - visibleCount).toLocaleString('en-US')}
          </Button>
        </div>
      )}

      {study && (
        <StudyModal
          words={study.words}
          initialIndex={study.index}
          starred={starred}
          onToggleStar={toggleStar}
          onClose={() => setStudy(null)}
          onProgress={rememberCard}
          showRomaji={showRomaji}
          thaiFont={thaiFont}
        />
      )}
    </div>
  );
}
