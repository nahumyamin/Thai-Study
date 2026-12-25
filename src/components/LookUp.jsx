import { BookOpen } from 'lucide-react';
import { setReturn } from '@/lib/rounds.js';

// A link from an exercise to the reference. The return bar brings the learner
// back to the same question afterwards.
export default function LookUp({ from, fromLabel, links, showPage }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <BookOpen className="size-4 text-muted-foreground" aria-hidden />
      {links.map(l => (
        <button
          key={l.label}
          type="button"
          className="underline underline-offset-4 py-1 cursor-pointer hover:decoration-2"
          onClick={() => { setReturn(from, fromLabel); showPage(l.page, l.opts); }}
        >
          {l.label}
        </button>
      ))}
    </p>
  );
}
