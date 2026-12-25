import { Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

// Shown before a guest starts something whose results would not be kept.
export default function GuestNotice({ showPage, children }) {
  const { user } = useAuth();
  if (user !== null) return null;
  return (
    <div className="flex gap-2.5 rounded-lg border border-border bg-muted p-3 mb-6 text-sm text-foreground">
      <Info className="size-4 mt-1 shrink-0" aria-hidden />
      <p className="leading-relaxed">
        {children ?? 'You’re practising as a guest. The full activity works, but scores and word progress aren’t recorded.'}{' '}
        <button type="button" onClick={() => showPage('signup')} className="underline underline-offset-4 font-semibold cursor-pointer">
          Create a free account
        </button>{' '}to save them.
      </p>
    </div>
  );
}
