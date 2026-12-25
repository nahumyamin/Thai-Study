import { ArrowRight } from 'lucide-react';
import { getHub, SECTIONS } from '../data/studyHubs.js';

// Illustrations already used on the pages they introduce
const SECTION_IMAGE = {
  study: { src: 'hero-illustration.png', className: 'object-contain' },
  culture: { src: 'idioms/water.png', className: 'object-cover object-top rounded-lg' },
};

// Landing page for a section (Study, Reference, Culture) or a study hub.
export default function StudyHubPage({ hub, showPage }) {
  const section = SECTIONS[hub];
  const data = section ?? getHub(hub);
  if (!data) return null;
  const image = SECTION_IMAGE[hub];
  const linkTo = (page) => ({
    href: `${import.meta.env.BASE_URL}${page}`,
    onClick: (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      showPage(page);
    },
  });

  return (
    <div className="max-w-[900px] mx-auto px-5 py-8">
      <div className="flex items-center gap-8 mb-10">
        <div className="flex-1 min-w-0">
          <h1 className="text-4xl font-serif font-normal mb-3">
            {data.title}{data.accent && <> <em className="text-primary-ink not-italic font-medium">{data.accent}</em></>}
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-[60ch]">{data.intro}</p>
        </div>
        {image && (
          <img src={`${import.meta.env.BASE_URL}${image.src}`} alt="" className={`hidden sm:block size-44 shrink-0 ${image.className}`} />
        )}
      </div>

      <ul className="border-t border-border">
        {data.tools.map(tool => (
          <li key={tool.page} className="border-b border-border">
            <a {...linkTo(tool.page)} className="group flex items-center gap-4 py-4 px-2 -mx-2 rounded-md hover:bg-accent">
              {tool.emoji && <span className="text-2xl leading-none shrink-0" aria-hidden>{tool.emoji}</span>}
              <span className="flex-1 min-w-0">
                <span className="text-lg font-serif group-hover:underline underline-offset-4">{tool.name}</span>
                {tool.note && <span className="ml-3 text-sm text-muted-foreground">{tool.note}</span>}
                <span className="block text-sm text-muted-foreground leading-relaxed">{tool.desc}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
