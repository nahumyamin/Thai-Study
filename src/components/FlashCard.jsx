import { topics } from '../data/vocab.js';
import { topicEn } from '../data/topicLabels.js';
import FlipCard from './FlipCard.jsx';
import SpeakButton from './SpeakButton.jsx';
import StarButton from './StarButton.jsx';
import AddToList from './AddToList.jsx';
import { cn } from '@/lib/utils';

const THAI_FONT_CLASS = { kanit: 'font-thai-kanit', 'noto-sans': 'font-thai-noto-sans', sriracha: 'font-thai-sriracha', athiti: 'font-thai-athiti' };

export default function FlashCard({ word, starred, onToggleStar, showRomaji = true, thaiFont = 'default', showTopic = true }) {
  return (
    <FlipCard
      strip={topics[word.topic]?.color || '#888'}
      frontLabel={word.thai}
      backLabel={`${word.thai}: ${word.en}`}
      front={<div lang="th" className={cn('text-[1.75rem] text-foreground text-center', THAI_FONT_CLASS[thaiFont] ?? 'font-thai-display')}>{word.thai}</div>}
      back={
        <>
          <div className="text-lg font-serif text-center leading-snug">{word.en}</div>
          {showRomaji && <div className="text-sm italic text-center text-zinc-200 mt-1">{word.rom}</div>}
          {word.ex && <div lang="th" className="text-sm text-center text-zinc-200 mt-1.5">{word.ex}</div>}
          {showTopic && <div className="absolute bottom-3 text-xs text-zinc-300">{topicEn(word.topic)}</div>}
        </>
      }
      actions={(flipped) => (
        <>
          <StarButton starred={starred} word={word.thai} onDark={flipped} onToggle={() => onToggleStar(word.thai)} />
          <span className="flex">
            <AddToList word={word.thai} onDark={flipped} />
            <SpeakButton text={word.thai} onDark={flipped} className="border-transparent bg-transparent" />
          </span>
        </>
      )}
    />
  );
}
