import { createContext, useContext, useEffect, useState } from 'react';
import { authRedirect, supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

async function ensureProfile(user) {
  if (!supabase) return;
  const { data } = await supabase.from('profiles').select('id').eq('id', user.id).single();
  if (!data) {
    await supabase.from('profiles').insert({
      id: user.id,
      display_name: user.user_metadata?.full_name ?? null,
      avatar_url: user.user_metadata?.avatar_url ?? null,
    });
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading
  // True after opening a "reset your password" email link
  const [recovering, setRecovering] = useState(authRedirect.recovery);

  useEffect(() => {
    if (!supabase) { setUser(null); return; }

    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) ensureProfile(u);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      const u = session?.user ?? null;
      setUser(u);
      if (u) ensureProfile(u);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInWithGoogle = () =>
    supabase?.auth.signInWithOAuth({
      provider: 'google',
      // pathname resolves to /Thai-Study/ on GitHub Pages and / on custom domain
      options: { redirectTo: window.location.origin + window.location.pathname },
    });

  // Where email links should land: the site root, whatever page we are on
  const homeUrl = window.location.origin + import.meta.env.BASE_URL;
  const requestPasswordReset = (email) => supabase.auth.resetPasswordForEmail(email, { redirectTo: homeUrl });
  const updatePassword = (password) => supabase.auth.updateUser({ password });
  const endRecovery = () => setRecovering(false);

  const signOut = async () => {
    // scope:'local' clears session locally without a server-side redirect
    await supabase?.auth.signOut({ scope: 'local' });
    // Replace the URL so the browser stays on the current domain/path
    window.history.replaceState(null, '', window.location.pathname);
  };

  return (
    <AuthContext.Provider value={{ user, signInWithGoogle, signOut, recovering, endRecovery, requestPasswordReset, updatePassword, linkError: authRedirect.error }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
