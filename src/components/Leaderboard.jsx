import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Button } from '@/components/ui/button';
import { useStored } from '@/lib/storage.js';

// Optional: hiding it is remembered in this browser, and nothing is fetched.
export default function Leaderboard({ showPage }) {
  const [hidden, setHidden] = useStored('thai-study-hide-leaderboard', false);
  const [entries, setEntries] = useState(null); // null = loading, 'error', or rows

  const load = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc('get_leaderboard', { limit_n: 10 });
      setEntries(error ? 'error' : data ?? []);
    } catch {
      setEntries('error');
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- set after the request resolves
  useEffect(() => { if (!hidden) load(); }, [hidden, load]);

  if (hidden) {
    return (
      <p className="text-sm text-muted-foreground">
        Leaderboard hidden. <button type="button" className="underline underline-offset-4 cursor-pointer py-1" onClick={() => setHidden(false)}>Show it</button>
      </p>
    );
  }

  return (
    <section aria-labelledby="leaders-heading">
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <h2 id="leaders-heading" className="text-2xl font-serif">Leaderboard</h2>
        <Button variant="ghost" onClick={() => setHidden(true)}>Hide</Button>
      </div>
      <p className="text-base text-muted-foreground mb-4">Learners with the most XP. Just for fun; it doesn’t affect your studies.</p>
      {entries === null && <p role="status" className="py-6 text-base text-muted-foreground">Loading the leaderboard…</p>}
      {entries === 'error' && (
        <div role="alert" className="py-4 text-base">
          <p className="mb-3">The leaderboard couldn’t be loaded.</p>
          <Button variant="outline" onClick={() => { setEntries(null); load(); }}>Try again</Button>
        </div>
      )}
      {Array.isArray(entries) && (entries.length === 0
        ? <p className="py-4 text-base text-muted-foreground">No one is listed yet.</p>
        : (
          <ol className="border-t border-border">
            {entries.map(e => (
              <li key={e.rank} className="flex items-baseline gap-3 border-b border-border py-2 text-base">
                <span className="font-serif text-xl text-primary-ink w-8 shrink-0">{e.rank}</span>
                <span className="flex-1 min-w-0 truncate">{e.nickname}</span>
                <span className="text-sm text-muted-foreground shrink-0">Level {e.level} · {Number(e.total_xp).toLocaleString('en-US')} XP</span>
              </li>
            ))}
          </ol>
        ))}
      <p className="text-sm text-muted-foreground mt-3">
        Nicknames are assigned automatically. Change yours on the <button type="button" className="underline underline-offset-4 cursor-pointer py-1" onClick={() => showPage('dashboard')}>Dashboard</button>.
      </p>
    </section>
  );
}
