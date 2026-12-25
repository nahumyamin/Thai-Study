import { useState, useEffect, useRef } from 'react';
import { Heart, Menu, Moon, Search, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '../lib/supabase.js';
import { getLevel } from '../lib/gamification.js';
import { SECTIONS, subnavFor } from '../data/studyHubs.js';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

const TOP = [...Object.values(SECTIONS).map(s => ({ id: s.id, label: s.label })), { id: 'about', label: 'About' }];

const iconBtn = 'inline-flex items-center justify-center size-11 rounded-md text-white/85 hover:text-white hover:bg-white/10 cursor-pointer';

function Avatar({ user, className }) {
  const url = user.user_metadata?.avatar_url;
  return url
    ? <img src={url} alt="" className={cn('rounded-full', className)} />
    : (
      <span className={cn('rounded-full bg-amber-400 flex items-center justify-center font-bold text-zinc-900', className)}>
        {(user.email?.[0] ?? '?').toUpperCase()}
      </span>
    );
}

function AccountMenu({ user, handleNav, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);
  const item = 'block w-full text-left px-4 py-2.5 text-sm text-white hover:bg-white/10 cursor-pointer';
  return (
    <div
      className="relative" ref={ref}
      onKeyDown={e => { if (e.key === 'Escape' && open) { setOpen(false); ref.current.querySelector('button').focus(); } }}
      onBlur={e => { if (open && e.relatedTarget && !ref.current.contains(e.relatedTarget)) setOpen(false); }}
    >
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Account menu" className={iconBtn}>
        <Avatar user={user} className="size-7 text-xs" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 w-44 rounded-lg border border-white/20 bg-zinc-800 shadow-xl overflow-hidden z-50">
          <button type="button" className={item} onClick={() => { setOpen(false); handleNav('dashboard'); }}>Dashboard</button>
          <button type="button" className={cn(item, 'border-t border-white/15')} onClick={() => { setOpen(false); onSignOut(); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}

export default function Nav({ activePage, activeGroup, showPage, onSearch, theme, onToggleTheme, showRomaji, onToggleRomaji, user, onSignOut }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const uid = user?.id;

  // Name and level for the mobile menu
  useEffect(() => {
    if (!uid || !supabase) return;
    let live = true;
    supabase.from('profiles').select('display_name, total_xp').eq('id', uid).single()
      .then(({ data }) => { if (live) setProfile(data); }, () => {});
    return () => { live = false; setProfile(null); };
  }, [uid]);

  const handleNav = (page) => { showPage(page); setMenuOpen(false); };
  const link = (page) => ({
    href: `${import.meta.env.BASE_URL}${page === 'home' ? '' : page}`,
    onClick: (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      handleNav(page);
    },
  });

  const subActive = subnavFor(activePage);
  const subPages = SECTIONS[activeGroup]?.tools ?? [];
  // Selected = underline + full white + bold, not colour alone
  const tab = (active) => cn(
    'px-4 border-b-[3px] whitespace-nowrap hover:text-white',
    active ? 'text-white border-amber-400 font-semibold' : 'text-white/80 border-transparent',
  );
  const Brand = (
    <a {...link('home')} className="font-serif text-base text-white py-3 pr-4 mr-1 whitespace-nowrap shrink-0">
      Thai <em className="text-amber-400 not-italic">Study</em>
    </a>
  );

  return (
    <header className="bg-zinc-900 text-white sticky top-0 z-50">
      <div className="flex flex-wrap items-center px-3 sm:px-5 border-b border-white/15">
        {Brand}
        <nav aria-label="Main" className="hidden md:flex flex-wrap items-center self-stretch">
          {TOP.map(t => (
            <a key={t.id} {...link(t.id)} aria-current={activePage === t.id ? 'page' : undefined}
              className={cn(tab(activeGroup === t.id), 'text-sm flex items-center self-stretch py-2')}>
              {t.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex flex-wrap items-center">
          <button type="button" onClick={() => handleNav('about')} className={cn(iconBtn, 'hidden sm:inline-flex text-amber-400')} aria-label="Support the site" title="Support the site">
            <Heart className="size-[1.1rem]" aria-hidden />
          </button>
          <button type="button" onClick={onSearch} className={iconBtn} aria-label="Search" title="Search (press /)"><Search className="size-5" aria-hidden /></button>
          <button type="button" onClick={onToggleRomaji} aria-pressed={showRomaji} aria-label="Romanization" title={showRomaji ? 'Hide romanization' : 'Show romanization'}
            className={cn(iconBtn, 'w-auto px-2 text-sm', !showRomaji && 'line-through text-white/75')}>
            rōm
          </button>
          <button type="button" onClick={onToggleTheme} className={iconBtn} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
            {theme === 'dark' ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
          </button>
          <div className="hidden md:block ml-1">
            {user ? <AccountMenu user={user} handleNav={handleNav} onSignOut={onSignOut} />
              : <button type="button" onClick={() => handleNav('login')} className="h-10 px-3 text-sm font-semibold rounded-md text-amber-300 hover:bg-white/10 cursor-pointer whitespace-nowrap">Log in</button>}
          </div>
          <button type="button" className={cn(iconBtn, 'md:hidden')} aria-label="Open menu" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}>
            <Menu className="size-6" aria-hidden />
          </button>
        </div>
      </div>

      {subPages.length > 0 && (
        <nav aria-label={SECTIONS[activeGroup].label} className="hidden md:flex flex-wrap px-5 bg-black/20 border-b border-white/15">
          {subPages.map(p => (
            <a key={p.page} {...link(p.page)} aria-current={activePage === p.page ? 'page' : undefined}
              className={cn(tab(subActive === p.page), 'text-sm px-3 py-2')}>
              {p.name}
            </a>
          ))}
        </nav>
      )}

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="inset-0 top-0 left-0 max-w-none sm:max-w-none translate-x-0 translate-y-0 rounded-none border-0 block overflow-y-auto bg-zinc-900 text-white p-0 pb-10 [&>button]:top-3 [&>button]:right-3 [&>button]:p-2 [&>button]:opacity-100">
          <DialogTitle className="font-serif text-lg font-normal px-5 py-4">Menu</DialogTitle>
          <DialogDescription className="sr-only">All sections of the site</DialogDescription>
          {user ? (
            <button type="button" onClick={() => handleNav('dashboard')} className="w-full flex items-center gap-3 px-5 py-3 text-left -outline-offset-4 hover:bg-white/10 cursor-pointer">
              <Avatar user={user} className="size-10 text-sm" />
              <span className="min-w-0">
                <span className="block font-semibold truncate">{profile?.display_name?.split(' ')[0] ?? user.email?.split('@')[0] ?? 'Your account'}</span>
                <span className="block text-sm text-white/80">Dashboard · Level {getLevel(profile?.total_xp ?? 0).level}</span>
              </span>
            </button>
          ) : (
            <button type="button" onClick={() => handleNav('login')} className="w-full px-5 py-3 text-left -outline-offset-4 hover:bg-white/10 cursor-pointer">
              <span className="block font-semibold text-amber-300">Log in or create an account</span>
              <span className="block text-sm text-white/80">Saves word progress and unlocks Spaced Review</span>
            </button>
          )}
          <nav aria-label="All pages">
            {Object.values(SECTIONS).map(section => (
              <div key={section.id} className="border-t border-white/20 mt-2 pt-2">
                <a {...link(section.id)} aria-current={activePage === section.id ? 'page' : undefined} className="block -outline-offset-4 px-5 py-2.5 font-serif text-lg text-amber-300">{section.label}</a>
                {section.tools.map(p => (
                  <a key={p.page} {...link(p.page)} aria-current={activePage === p.page ? 'page' : undefined}
                    className={cn('block -outline-offset-4 pl-7 pr-5 py-2.5 text-base border-l-4', subActive === p.page ? 'border-amber-400 bg-white/10 font-semibold' : 'border-transparent')}>
                    {p.name}
                  </a>
                ))}
              </div>
            ))}
            <div className="border-t border-white/20 mt-2 pt-2">
              <a {...link('about')} className="block -outline-offset-4 px-5 py-2.5 text-base">About</a>
              {user && <button type="button" onClick={() => { setMenuOpen(false); onSignOut(); }} className="block -outline-offset-4 w-full text-left px-5 py-2.5 text-base cursor-pointer">Sign out</button>}
            </div>
          </nav>
        </DialogContent>
      </Dialog>
    </header>
  );
}
