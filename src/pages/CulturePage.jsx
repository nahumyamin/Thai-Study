import { Check, ExternalLink } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ANTHEMS } from '../data/culture.js';
import { Separator } from '@/components/ui/separator';
import { useRomaji } from '../context/RomajiContext.jsx';
import { cn } from '@/lib/utils';

function FactRow({ label, value }) {
  return (
    <div className="flex gap-3 text-sm py-2 border-b border-border last:border-b-0">
      <span className="text-xs font-semibold text-muted-foreground w-16 shrink-0 pt-px">
        {label}
      </span>
      <span className="text-foreground leading-snug">{value}</span>
    </div>
  );
}

function AnthemPanel({ anthem }) {
  const { showRomaji } = useRomaji();
  return (
    <div className="animate-page-in">
      {/* Context */}
      <p className="text-sm text-muted-foreground leading-relaxed mb-6 max-w-[72ch]">
        {anthem.intro}
      </p>

      {/* Facts + video side by side */}
      <div className="flex flex-col md:flex-row gap-5 mb-8">
        <div className="rounded-lg border border-border bg-muted/20 px-4 py-1 md:w-[380px] shrink-0">
          {anthem.facts.map(f => (
            <FactRow key={f.label} label={f.label} value={f.value} />
          ))}
        </div>
        <div className="flex-1">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${anthem.youtubeId}`}
            title={anthem.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            className="w-full aspect-video rounded-lg border border-border bg-muted"
          />
          {/* An embed can't report that it was blocked, so the link is always there */}
          <a href={`https://www.youtube.com/watch?v=${anthem.youtubeId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 py-2 text-sm underline underline-offset-4">
            Video not loading? Watch it on YouTube <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
      </div>

      {/* Lyrics */}
      <div className="mb-2">
        <h2 className="font-serif text-xl font-normal mb-4">Lyrics</h2>
        <div className="rounded-lg border border-border overflow-hidden">
          {anthem.lines.map((line, i) => (
            <div
              key={i}
              className={cn(
                'grid grid-cols-1 md:grid-cols-2 gap-x-6',
                i % 2 === 0 ? 'bg-card' : 'bg-muted/20'
              )}
            >
              {/* Thai side */}
              <div className="px-4 pt-3 pb-1 md:pb-3 border-b md:border-b-0 md:border-r border-border/50">
                <div className="font-thai-display text-xl text-foreground leading-relaxed">
                  {line.thai}
                </div>
                {showRomaji && (
                  <div className="text-xs italic text-muted-foreground mt-0.5">
                    {line.rom}
                  </div>
                )}
              </div>
              {/* English side */}
              <div className="px-4 pb-3 pt-1 md:pt-3 flex items-center">
                <span className="text-sm text-muted-foreground leading-relaxed">
                  {line.en}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footnote */}
      {anthem.note && (
        <p className="mt-4 text-xs text-muted-foreground italic leading-relaxed max-w-[60ch]">
          Note: {anthem.note}
        </p>
      )}
    </div>
  );
}

export default function CulturePage() {
  const [params, setParams] = useSearchParams();
  const anthem = ANTHEMS.find(a => a.id === params.get('item')) ?? ANTHEMS[0];
  const activeTab = anthem.id;
  const setActiveTab = (item) => setParams({ item }, { replace: true });

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Thai <em className="text-primary-ink not-italic font-medium">Anthems</em>
      </h1>
      <Separator className="mb-6" />

      {/* Tab pills */}
      <div className="flex flex-wrap gap-2 mb-8">
        {ANTHEMS.map(a => {
          const active = activeTab === a.id;
          return (
            <button
              key={a.id}
              onClick={() => setActiveTab(a.id)}
              aria-pressed={active}
              className="chip"
            >
              {active && <Check className="size-4" aria-hidden />}
              <span>{a.title}<span lang="th" className="block text-sm font-normal">{a.thaiTitle}</span></span>
            </button>
          );
        })}
      </div>

      {/* Active panel */}
      <AnthemPanel key={anthem.id} anthem={anthem} />
    </div>
  );
}
