// Suggested study sequences. Steps only point at pages that exist; `opts`
// becomes the query string. Levels follow the passage levels used on the site.
export const LEVELS = [
  { value: 'new',          label: 'New to Thai',  hint: 'You can’t read the script yet.' },
  { value: 'beginner',     label: 'Beginner',     hint: 'You read slowly and know common words.' },
  { value: 'intermediate', label: 'Intermediate', hint: 'You can follow a short everyday text.' },
  { value: 'advanced',     label: 'Advanced',     hint: 'You read longer texts and want range and precision.' },
];

export const GOALS = [
  { value: 'read',  label: 'Read Thai' },
  { value: 'speak', label: 'Speak and be understood' },
  { value: 'grow',  label: 'Grow my vocabulary' },
];

const s = (id, page, title, why, opts) => ({ id, page, title, why, opts });

const SCRIPT = [
  s('consonants', 'consonant-cards', 'Meet the consonants', 'Class and sound first: the class decides the tone.'),
  s('sounds', 'pronunciation', 'Hear the five tones', 'Know what you are listening for before you memorise words.'),
];

export const PATHS = {
  read: {
    new: [...SCRIPT,
      s('rush-relaxed', 'rush', 'Sort consonants by class', 'Choose “No time limit” and aim for accuracy.'),
      s('clusters', 'clusters', 'Read consonant clusters', 'Two letters that open one syllable.'),
      s('p-beg', 'passages', 'Try a beginner passage', 'Tap any word for its meaning, and turn on the translation.', { level: 'beginner' })],
    beginner: [
      s('strategies', 'reading', 'Find where words begin', 'Thai has no spaces between words.'),
      s('p-beg', 'passages', 'Read beginner passages', 'Read once for the gist, then again with word help.', { level: 'beginner' }),
      s('cloze', 'cloze', 'Fill the blank', 'Practise the words inside real sentences.'),
      s('fonts', 'fonts', 'Read other typefaces', 'Signs and menus rarely use textbook fonts.')],
    intermediate: [
      s('p-int', 'passages', 'Read an intermediate passage', 'Answer the discussion questions aloud or in writing.', { level: 'intermediate' }),
      s('complex', 'grammar', 'Review complex sentences', 'Relative clauses and connectors carry most longer sentences.', { cat: 'complex' }),
      s('cloze', 'cloze', 'Fill the blank', 'Check that the new words stuck.'),
      s('fonts', 'fonts', 'Read other typefaces', 'Loopless and handwritten styles.')],
    advanced: [
      s('p-adv', 'passages', 'Read an advanced passage', 'Try it with the translation off.', { level: 'advanced' }),
      s('register', 'register', 'Compare registers', 'Formal writing uses different words, not just longer ones.'),
      s('writing', 'reading', 'Write a short response', 'Use the writing strategies on one discussion question.', { tab: 'writing' })],
  },
  speak: {
    new: [SCRIPT[1],
      s('basics', 'grammar', 'Learn the basic sentence', 'Subject, verb, object, and no conjugation.', { cat: 'basics' }),
      s('food', 'food', 'Order food', 'Whole phrases with audio you can repeat.'),
      SCRIPT[0]],
    beginner: [
      s('questions', 'grammar', 'Ask and answer questions', 'Question words stay where the answer goes.', { cat: 'questions' }),
      s('scramble', 'scramble', 'Put sentences in order', 'Say each one aloud once it is right.'),
      s('classifiers', 'classifier-drop', 'Count things', 'You need a classifier whenever you use a number.'),
      s('polite', 'register', 'Sound polite', 'Learn the polite form first and relax it later.')],
    intermediate: [
      s('hunter', 'mistake-hunter', 'Spot common mistakes', 'These are the errors listeners notice.'),
      s('fluency', 'grammar', 'Sound natural', 'What to leave out matters as much as what to add.', { cat: 'fluency' }),
      s('playbook', 'playbooks', 'Stop translating in your head', 'A method for building the sentence in Thai.'),
      s('register', 'register', 'Match the situation', 'Switch between polite and casual.')],
    advanced: [
      s('idioms', 'idioms', 'Use idioms', 'Learn the literal image, then the situation it fits.'),
      s('register', 'register', 'Move between registers', 'Say one idea four ways.'),
      s('p-adv', 'passages', 'Discuss an advanced passage', 'Use its questions as speaking prompts.', { level: 'advanced' })],
  },
  grow: {
    new: [SCRIPT[1],
      s('cards', 'cards', 'Study one topic of flashcards', 'Pick a single topic, such as Food.'),
      s('quiz', 'quiz', 'Take a 10-question quiz', 'Recalling a word teaches more than rereading it.')],
    beginner: [
      s('cards', 'cards', 'Study one topic of flashcards', 'Pick one you will use this week.'),
      s('quiz', 'quiz', 'Quiz that topic', 'Multiple choice first, then typing.'),
      s('cloze', 'cloze', 'Use the words in sentences', 'The same words, now in context.'),
      s('mistakes', 'mistakes', 'Clear your mistake notebook', 'Retry only what you missed.')],
    intermediate: [
      s('p-int', 'passages', 'Collect words from a passage', 'Add words to a list as you read.', { level: 'intermediate' }),
      s('lists', 'lists', 'Practise your own list', 'Words you chose are easier to remember.'),
      s('quiz', 'quiz', 'Type the words', 'Switch the quiz to “Type the word”.'),
      s('review', 'review', 'Keep them with Spaced Review', 'Needs a free account, so the schedule can be saved.')],
    advanced: [
      s('collocations', 'grammar', 'Learn words in pairs', 'Verb and noun chunks (pattern 56).', { item: '56' }),
      s('p-adv', 'passages', 'Mine an advanced passage', 'Add unfamiliar words to a list.', { level: 'advanced' }),
      s('idioms', 'idioms', 'Add idioms', 'Vocabulary that carries culture with it.')],
  },
};

// Self-check: passages of rising difficulty, looked up by title
export const CHECK_TEXTS = [
  { level: 'beginner',     title: 'น้ำดื่ม — Drinking Water' },
  { level: 'intermediate', title: 'ค่าไฟฟ้า — Electricity Bills' },
  { level: 'advanced',     title: 'แรงงานต่างด้าว — Migrant Workers' },
];
