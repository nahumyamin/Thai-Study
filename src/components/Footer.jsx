import { SECTIONS, STUDY_HUBS } from '../data/studyHubs.js';

const KOFI_URL = 'https://ko-fi.com/thaistudy';

const COLUMNS = [
  ...STUDY_HUBS.map(h => ({ id: h.id, title: h.label, links: h.tools })),
  ...['reference', 'culture'].map(id => ({ id, title: SECTIONS[id].label, links: SECTIONS[id].tools })),
];

function KofiIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 21.593c-5.63-5.539-11-10.297-11-14.402 0-3.791 3.068-5.191 5.281-5.191 1.312 0 4.151.501 5.719 4.457 1.59-3.968 4.464-4.447 5.726-4.447 2.54 0 5.274 1.621 5.274 5.181 0 4.069-5.136 8.625-11 14.402z" />
    </svg>
  );
}

export default function Footer({ showPage, onFeedback }) {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-zinc-900 text-white border-t border-white/10 mt-16">
      <div className="max-w-[1200px] mx-auto px-5 py-12">

        {/* Link grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-10 mb-12">
          {COLUMNS.map(section => (
            <div key={section.title}>
              <h2 className="mb-2">
                <a href={`${import.meta.env.BASE_URL}${section.id}`} onClick={(e) => { e.preventDefault(); showPage(section.id); }} className="font-serif text-base text-amber-300 hover:underline underline-offset-4">
                  {section.title}
                </a>
              </h2>
              <ul className="flex flex-col">
                {section.links.map(link => (
                  <li key={link.page}>
                    <a
                      href={`${import.meta.env.BASE_URL}${link.page}`}
                      onClick={(e) => { e.preventDefault(); showPage(link.page); }}
                      className="inline-block py-1 text-sm text-white/85 hover:text-white hover:underline underline-offset-4"
                    >
                      {link.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-8 border-t border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-sm text-white/75">© {year} Thai Study</span>
            <a
              href={`${import.meta.env.BASE_URL}about`}
              onClick={(e) => { e.preventDefault(); showPage('about'); }}
              className="text-sm py-1 text-white/85 underline underline-offset-4"
            >
              About
            </a>
            <button type="button" onClick={onFeedback} className="text-sm py-1 text-white/85 underline underline-offset-4 cursor-pointer">
              Give feedback
            </button>
          </div>

          <a
            href={KOFI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-zinc-900 text-sm font-semibold transition-colors"
          >
            <KofiIcon />
            Support on Ko-fi
          </a>
        </div>

      </div>
    </footer>
  );
}
