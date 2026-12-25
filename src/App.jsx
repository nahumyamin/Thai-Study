import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Nav from './components/Nav.jsx';
import { track } from './lib/analytics.js';
import SearchOverlay from './components/SearchOverlay.jsx';
import HomePage from './pages/HomePage.jsx';
import FlashcardsPage from './pages/FlashcardsPage.jsx';
import GrammarPage from './pages/GrammarPage.jsx';
import PronunciationPage from './pages/PronunciationPage.jsx';
import QuizPage from './pages/QuizPage.jsx';
import ReviewPage from './pages/ReviewPage.jsx';
import ClozePage from './pages/ClozePage.jsx';
import StudyHubPage from './pages/StudyHubPage.jsx';
import { STUDY_HUBS, SECTIONS, breadcrumbFor, hubForPage, sectionForPage } from './data/studyHubs.js';
import MistakesPage from './pages/MistakesPage.jsx';
import ListsPage from './pages/ListsPage.jsx';
import PathwaysPage from './pages/PathwaysPage.jsx';
import ReturnBar from './components/ReturnBar.jsx';
import SaveNotices from './components/SaveNotices.jsx';
import { readRaw, useStored, writeRaw } from './lib/storage.js';
import { COUNTS, fmt } from './lib/contentCounts.js';
import { setLastActivity } from './lib/activity.js';
import { clearReturn, getReturn } from './lib/rounds.js';
import ClassifiersPage from './pages/ClassifiersPage.jsx';
import NumbersPage from './pages/NumbersPage.jsx';
import ClassRushPage from './pages/ClassRushPage.jsx';
import ConsonantCardsPage from './pages/ConsonantCardsPage.jsx';
import ScramblePage from './pages/ScramblePage.jsx';
import ClassifierDropPage from './pages/ClassifierDropPage.jsx';
import MistakeHunterPage from './pages/MistakeHunterPage.jsx';
import ReadingPassagesPage from './pages/ReadingPassagesPage.jsx';
import MonthsPage from './pages/MonthsPage.jsx';
import ConsonantClustersPage from './pages/ConsonantClustersPage.jsx';
import ReadingStrategiesPage from './pages/ReadingStrategiesPage.jsx';
import CulturePage from './pages/CulturePage.jsx';
import IdiomsPage from './pages/IdiomsPage.jsx';
import FestivalsPage from './pages/FestivalsPage.jsx';
import FoodPage from './pages/FoodPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import FontGamePage from './pages/FontGamePage.jsx';
import PlaybooksPage from './pages/PlaybooksPage.jsx';
import AboutPage from './pages/AboutPage.jsx';
import { Button } from './components/ui/button.jsx';
import AuthModal from './components/AuthModal.jsx';
import FeedbackButton from './components/FeedbackButton.jsx';
import Footer from './components/Footer.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { useRomaji } from './context/RomajiContext.jsx';

const VALID_PAGES = new Set([
  'home', 'dashboard', 'about', 'numbers',
  ...Object.values(SECTIONS).flatMap(x => [x.id, ...x.tools.map(t => t.page)]),
  ...STUDY_HUBS.flatMap(h => h.tools.map(t => t.page)),
]);

const BASE_URL = 'https://thai-study.com';

const PAGE_META = {
  home:         { title: 'Thai Study — Learn Thai Vocabulary, Grammar & Pronunciation', description: `Free Thai language learning app with ${fmt(COUNTS.words)} vocabulary flashcards, ${COUNTS.grammar} grammar patterns, ${COUNTS.passages} reading passages, tones, classifiers, idioms, festivals, and interactive games. Study Thai online at your own pace.` },
  dashboard:    { title: 'Dashboard — Thai Study', description: 'Track your Thai language learning progress, streaks, XP, and mastery across all vocabulary and practice tools on Thai Study.' },
  study:        { title: 'Study Thai — Thai Study', description: 'Thai practice by skill: vocabulary, grammar, reading and script, plus your own lists and mistake notebook.' },
  reference:    { title: 'Thai Reference — Thai Study', description: 'Thai reference guides: grammar patterns, pronunciation, clusters, numbers and classifiers, strategies, registers and playbooks.' },
  culture:      { title: 'Thai Culture — Thai Study', description: 'Thai festivals, food, idioms and anthems, each with vocabulary in Thai script, romanization and English.' },
  'my-practice':{ title: 'My Practice — Thai Study', description: 'Learning paths, your mistake notebook and your own Thai word lists.' },
  pathways:     { title: 'Learning Paths — Thai Study', description: 'A suggested order for learning Thai by goal and level, with a short self-check. Skip any step.' },
  mistakes:     { title: 'Mistake Notebook — Thai Study', description: 'The questions you missed, grouped by pattern, with explanations and a focused retry.' },
  lists:        { title: 'My Lists — Thai Study', description: 'Build and name your own Thai word lists and practise them.' },
  words:        { title: 'Vocabulary Practice — Thai Study', description: `Practice Thai vocabulary with flashcards, quizzes, spaced repetition review, and fill-in-the-blank exercises. ${fmt(COUNTS.words)} words across ${COUNTS.topics} topics.` },
  sentences:    { title: 'Grammar Practice — Thai Study', description: 'Practice Thai grammar with word scramble, mistake hunter, and classifier drop games. Build correct Thai sentences through interactive exercises.' },
  script:       { title: 'Reading & Script — Thai Study', description: 'Build Thai reading skills with consonant class drills, graded reading passages, Thai months, and font recognition. Master the Thai alphabet and script.' },
  cards:        { title: 'Flashcards — Thai Study', description: `Learn Thai vocabulary with ${fmt(COUNTS.words)} interactive flashcards across ${COUNTS.topics} topics including food, transport, health, and money.` },
  quiz:         { title: 'Vocabulary Quiz — Thai Study', description: `Test your Thai vocabulary knowledge with multiple-choice and typed recall quizzes. Choose any topic or mix all ${fmt(COUNTS.words)} words.` },
  review:       { title: 'Spaced Review — Thai Study', description: 'Review Thai vocabulary with spaced repetition — focus on the words due today based on your personal memory schedule.' },
  cloze:        { title: 'Fill the Blank — Thai Study', description: 'Practice Thai vocabulary in context by filling in missing words inside real example sentences.' },
  rush:         { title: 'Class Rush — Thai Study', description: 'Sort Thai consonants into their correct classes (high, mid, low) against the clock in this fast-paced flashcard game.' },
  'consonant-cards': { title: 'Consonant Cards — Thai Study', description: 'Flip flashcards for all 44 Thai consonants to learn each one\'s class, initial sound, and whether it forms a dead or live syllable as a final.' },
  scramble:         { title: 'Scramble — Thai Study', description: 'Reorder scrambled Thai words into grammatically correct sentences. Grammar tips are revealed with every correct answer.' },
  'classifier-drop':{ title: 'Classifier Drop — Thai Study', description: 'Pick the correct Thai noun classifier for each word and see the rule behind each answer. No timer.' },
  'mistake-hunter': { title: 'Mistake Hunter — Thai Study', description: 'Find the single grammar mistake hidden in each Thai sentence and sharpen your eye for correct Thai structure.' },
  passages:     { title: 'Reading Passages — Thai Study', description: 'Read graded Thai texts with vocabulary support and comprehension questions. Build real reading fluency with authentic Thai content.' },
  months:       { title: 'Thai Months — Thai Study', description: 'Learn all 12 Thai months in Thai script with pronunciation, romanization, and a built-in quiz. Master the Thai calendar.' },
  grammar:      { title: 'Grammar Patterns — Thai Study', description: 'Study Thai grammar patterns with example sentences, English explanations, and usage notes. Essential grammar for speaking and reading Thai.' },
  pronunciation:{ title: 'Pronunciation & Tones — Thai Study', description: 'Master Thai tones, vowel sounds, and consonant classes with visual guides and interactive reference tables.' },
  classifiers:  { title: 'Numbers & Classifiers — Thai Study', description: 'Complete reference for Thai numbers (0–1,000,000) and noun classifiers grouped by category with examples.' },
  reading:      { title: 'Reading & Writing Strategies — Thai Study', description: 'Learn strategies for decoding Thai script: vowel placement, silent letters, tone marks, and reading flow for beginners and intermediate learners.' },
  register:     { title: 'Thai Registers — Thai Study', description: 'Understand Thai speech registers — formal, polite, colloquial, and regal — with vocabulary comparisons and usage guidance.' },
  fonts:        { title: 'Font Recognition — Thai Study', description: 'Train your eye to recognise Thai words across five very different typefaces: Sriracha, Charmonman, Srisakdi, Mali, and Chonburi.' },
  playbooks:    { title: 'Study Playbooks — Thai Study', description: 'Structured study plans for learning Thai systematically — whether you are a complete beginner or working towards reading fluency.' },
  about:        { title: 'About — Thai Study', description: 'Thai Study is a free Thai language learning app. Learn about the project and support its development on Ko-fi.' },
  anthems:      { title: 'Thai Anthems — Thai Study', description: 'Explore Thai national and royal anthems with lyrics in Thai script, romanization, and English translation. Learn about Thai cultural heritage.' },
  idioms:       { title: 'Thai Idioms — Thai Study', description: 'Discover Thai idioms and proverbs with meanings, literal translations, and illustrated examples. Enrich your Thai with culturally rich expressions.' },
  festivals:    { title: 'Festivals & Calendar — Thai Study', description: 'Explore major Thai festivals — Songkran, Loy Krathong, Makha Bucha, and more — with dates, traditions, and key vocabulary.' },
  food:         { title: 'Thai Food — Thai Study', description: 'Learn Thai food vocabulary with names in Thai script, romanization, and descriptions of popular dishes, ingredients, and flavors.' },
  numbers:      { title: 'Numbers — Thai Study', description: 'Learn Thai numbers from 0 to 1,000,000 with Thai script, romanization, and pronunciation. Essential Thai counting vocabulary.' },
  clusters:     { title: 'Consonant Clusters — Thai Study', description: 'Complete reference for Thai consonant clusters — two and three consonant combinations with their romanized pronunciation and example words.' },
};

function pageUrl(page) {
  return page === 'home' ? `${BASE_URL}/` : `${BASE_URL}/${page}`;
}

function updatePageMeta(page) {
  const m = PAGE_META[page] ?? PAGE_META.home;
  const url = pageUrl(page);
  document.title = m.title;
  const set = (sel, attr, val) => { const el = document.querySelector(sel); if (el) el.setAttribute(attr, val); };
  set('meta[name="description"]', 'content', m.description);
  set('link[rel="canonical"]', 'href', url);
  set('meta[property="og:title"]', 'content', m.title);
  set('meta[property="og:description"]', 'content', m.description);
  set('meta[property="og:url"]', 'content', url);
  set('meta[name="twitter:title"]', 'content', m.title);
  set('meta[name="twitter:description"]', 'content', m.description);
  set('meta[name="twitter:url"]', 'content', url);
}

function pageFromPath(pathname) {
  const slug = pathname.replace(/^\//, '').replace(/\/$/, '') || 'home';
  return VALID_PAGES.has(slug) ? slug : 'home';
}

// Section › hub › page, on every page below the top level
function Breadcrumb({ activePage, showPage }) {
  const crumbs = breadcrumbFor(activePage);
  if (!crumbs) return null;
  return (
    <nav className="border-b border-border bg-muted" aria-label="Breadcrumb">
      <ol className="max-w-[1200px] mx-auto px-5 py-1.5 flex flex-wrap items-center gap-x-2 text-sm">
        {crumbs.map((c, i) => (
          <li key={c.page} className="flex items-center gap-2">
            {i > 0 && <span className="text-muted-foreground" aria-hidden>/</span>}
            {i === crumbs.length - 1
              ? <span aria-current="page" className="font-semibold">{c.label}</span>
              : (
                <a
                  href={`${import.meta.env.BASE_URL}${c.page}`}
                  onClick={(e) => { e.preventDefault(); showPage(c.page); }}
                  className="py-1 underline underline-offset-4 decoration-muted-foreground hover:decoration-2"
                >
                  {c.label}
                </a>
              )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function App() {
  const { user, signOut, recovering, endRecovery, linkError } = useAuth();
  // Goes up when an account signs out or is switched (not when a guest signs in or
  // a token is refreshed). It restarts the page, so nothing on screen carries over.
  const uid = user === undefined ? undefined : user?.id ?? null;
  const [account, setAccount] = useState({ uid, epoch: 0 });
  if (uid !== account.uid) setAccount({ uid, epoch: account.epoch + (account.uid ? 1 : 0) });
  const navigate = useNavigate();
  const location = useLocation();
  const activePage = pageFromPath(location.pathname);
  const [authModalOpen, setAuthModalOpen] = useState(!!linkError);
  const [authModalMode, setAuthModalMode] = useState(linkError ? 'forgot' : 'signup');
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [theme, setTheme] = useState(() => readRaw('thai-study-theme') || 'light');
  const [starredWords, setStarredWords] = useStored('thai-study-starred', []);
  const starred = useMemo(() => new Set(starredWords), [starredWords]);
  const { showRomaji, toggleRomaji } = useRomaji();

  // `opts` become the query string, e.g. showPage('passages', { p: 3 })
  const showPage = (page, opts) => {
    if (page === 'login') {
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    if (page === 'signup') {
      setAuthModalMode('signup');
      setAuthModalOpen(true);
      return;
    }
    const query = opts ? `?${new URLSearchParams(opts)}` : '';
    navigate(page === 'home' ? '/' : `/${page}${query}`);
  };

  // “Back to Quiz, question 4” belonged to the account that left
  useEffect(() => { if (account.epoch) clearReturn(); }, [account.epoch]);

  // New page: update the meta tags and start at the top
  useEffect(() => {
    updatePageMeta(activePage);
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activePage]);

  // Remember where to continue: practice tools, and the open passage
  useEffect(() => {
    if (hubForPage(activePage) && !STUDY_HUBS.some(h => h.id === activePage)) {
      setLastActivity(activePage, activePage === 'passages' ? location.search : '');
      // Starting an exercise some other way drops a pending "Back to…"
      const back = getReturn();
      if (back && !back.resume && activePage !== 'passages') clearReturn();
    }
  }, [activePage, location.search]);

  // Track section navigation — skip first render (GA4 handles initial page_view automatically)
  const isFirstNav = useRef(true);
  useEffect(() => {
    if (isFirstNav.current) { isFirstNav.current = false; return; }
    track('page_view', {
      page_title: PAGE_META[activePage]?.title ?? PAGE_META.home.title,
      page_location: window.location.href,
    });
  }, [activePage]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !searchOpen && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'SELECT' && !document.querySelector('[role="dialog"]')) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  // On <html>, so dialogs (rendered outside the app root) follow the theme too
  useLayoutEffect(() => {
    if (theme === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    writeRaw('thai-study-theme', next);
  };

  const toggleStar = (thai) => {
    setStarredWords(ws => ws.includes(thai) ? ws.filter(w => w !== thai) : [...ws, thai]);
  };

  const activeGroup = activePage === 'about' ? 'about' : sectionForPage(activePage);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[300] focus:bg-background focus:px-4 focus:py-2 focus:rounded-md">Skip to content</a>
      <Nav
        activePage={activePage}
        activeGroup={activeGroup}
        showPage={showPage}
        onSearch={() => setSearchOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        showRomaji={showRomaji}
        onToggleRomaji={toggleRomaji}
        user={user}
        onSignOut={async () => { await signOut(); showPage('home'); }}
      />
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} showPage={showPage} />}
      {recovering && user ? (
        <AuthModal initialMode="reset" onClose={endRecovery} />
      ) : authModalOpen && (
        <AuthModal
          initialMode={authModalMode}
          initialError={authModalMode === 'forgot' && linkError ? 'That email link has expired or was already used. Request a new one here.' : null}
          onClose={() => setAuthModalOpen(false)}
        />
      )}
      <FeedbackButton open={feedbackOpen} onOpenChange={setFeedbackOpen} />

      <main id="main" tabIndex={-1} key={`${activePage}:${account.epoch}`} className="animate-page-in outline-none">
        <Breadcrumb activePage={activePage} showPage={showPage} />

        {activePage === 'dashboard' && (user ? <DashboardPage key={user.id} showPage={showPage} /> : (
          <div className="max-w-[560px] mx-auto px-5 py-16">
            <h1 className="text-3xl font-serif font-normal mb-3">Dashboard</h1>
            {user === undefined ? <p role="status">Checking your account…</p> : (
              <>
                <p className="text-base text-muted-foreground mb-6">
                  Your dashboard shows saved word progress, due reviews and streaks, so it needs an account.
                  Every exercise and guide is open without one.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="lg" onClick={() => showPage('login')}>Log in</Button>
                  <Button size="lg" variant="outline" onClick={() => showPage('signup')}>Create a free account</Button>
                </div>
              </>
            )}
          </div>
        ))}
        {activePage === 'home'          && <HomePage showPage={showPage} />}
        {(SECTIONS[activePage] || STUDY_HUBS.some(h => h.id === activePage)) && <StudyHubPage hub={activePage} showPage={showPage} />}
        {activePage === 'cards'         && <FlashcardsPage key={location.search} starred={starred} toggleStar={toggleStar} showRomaji={showRomaji} showPage={showPage} />}
        {activePage === 'grammar'       && <GrammarPage showPage={showPage} />}
        {activePage === 'pronunciation' && <PronunciationPage showPage={showPage} />}
        {activePage === 'quiz'          && <QuizPage starred={starred} showRomaji={showRomaji} showPage={showPage} />}
        {activePage === 'review'        && <ReviewPage key={user?.id ?? 'guest'} starred={starred} showRomaji={showRomaji} showPage={showPage} />}
        {activePage === 'cloze'         && <ClozePage starred={starred} showRomaji={showRomaji} showPage={showPage} />}
        {activePage === 'classifiers'   && <ClassifiersPage showPage={showPage} />}
        {activePage === 'reading'       && <ReadingStrategiesPage showPage={showPage} />}
        {activePage === 'register'      && <RegisterPage showPage={showPage} />}
        {activePage === 'fonts'         && <FontGamePage showPage={showPage} />}
        {activePage === 'playbooks'     && <PlaybooksPage showPage={showPage} />}
        {activePage === 'about'         && <AboutPage showPage={showPage} />}
        {activePage === 'numbers'       && <NumbersPage />}
        {activePage === 'rush'          && <ClassRushPage showPage={showPage} />}
        {activePage === 'consonant-cards' && <ConsonantCardsPage />}
        {activePage === 'scramble'          && <ScramblePage showPage={showPage} />}
        {activePage === 'classifier-drop'  && <ClassifierDropPage showPage={showPage} />}
        {activePage === 'mistake-hunter'   && <MistakeHunterPage showPage={showPage} />}
        {activePage === 'passages'      && <ReadingPassagesPage showPage={showPage} />}
        {activePage === 'months'        && <MonthsPage />}
        {activePage === 'clusters'      && <ConsonantClustersPage />}
        {activePage === 'anthems'       && <CulturePage />}
        {activePage === 'pathways'      && <PathwaysPage showPage={showPage} />}
        {activePage === 'mistakes'      && <MistakesPage showPage={showPage} />}
        {activePage === 'lists'         && <ListsPage starred={starred} toggleStar={toggleStar} showPage={showPage} />}
        {activePage === 'idioms'        && <IdiomsPage />}
        {activePage === 'festivals'     && <FestivalsPage />}
        {activePage === 'food'          && <FoodPage />}
      </main>
      <div className="sticky bottom-0 z-40">
        <SaveNotices />
        <ReturnBar activePage={activePage} showPage={showPage} />
      </div>

      <Footer showPage={showPage} onFeedback={() => setFeedbackOpen(true)} />
    </div>
  );
}

export default App;
