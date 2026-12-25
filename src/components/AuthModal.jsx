import { useState } from 'react';
import { CircleAlert, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import { friendlyAuthError } from '@/lib/authErrors.js';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

const COPY = {
  signup: { title: 'Create a free account', desc: 'Saves your word progress, spaced review schedule, streak and daily sentences.', submit: 'Create account', busy: 'Creating account…' },
  login:  { title: 'Log in', desc: 'Pick up your saved progress on any device.', submit: 'Log in', busy: 'Logging in…' },
  forgot: { title: 'Reset your password', desc: 'Enter your account email and we’ll send a link to choose a new password.', submit: 'Send reset link', busy: 'Sending…' },
  reset:  { title: 'Choose a new password', desc: 'You’re signed in through the link from your email. Set a new password to finish.', submit: 'Save new password', busy: 'Saving…' },
};

function Field({ id, label, hint, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-1">{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className="w-full h-11 rounded-md border border-input bg-background px-3 text-base" {...props} />
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

// Mounted only while open (see App), so every opening starts clean.
export default function AuthModal({ onClose, initialMode = 'signup', initialError = null }) {
  const { signInWithGoogle, requestPasswordReset, updatePassword } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // null | 'confirm' | 'reset-sent' | 'updated'

  const switchTo = (m) => { setMode(m); setError(null); setDone(null); setPassword(''); setConfirm(''); };

  const run = async (action) => {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result?.error) { setError(friendlyAuthError(result.error)); return null; }
      return result ?? {};
    } catch (e) {
      setError(friendlyAuthError(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const address = email.trim();
    if (mode === 'reset' && password !== confirm) { setError('The two passwords don’t match.'); return; }

    if (mode === 'signup') {
      const res = await run(() => supabase.auth.signUp({
        email: address, password,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      }));
      if (!res) return;
      // Supabase reports an existing address as a user without identities
      if (res.data?.user && res.data.user.identities?.length === 0) setError('An account with this email already exists. Log in, or reset your password.');
      else if (res.data?.session) onClose();
      else setDone('confirm');
    } else if (mode === 'login') {
      if (await run(() => supabase.auth.signInWithPassword({ email: address, password }))) onClose();
    } else if (mode === 'forgot') {
      if (await run(() => requestPasswordReset(address))) setDone('reset-sent');
    } else if (await run(() => updatePassword(password))) setDone('updated');
  };

  const copy = COPY[mode];

  if (done) {
    const message = {
      confirm: { title: 'Check your email', body: <>We sent a confirmation link to <strong>{email}</strong>. Open it to activate your account.</> },
      'reset-sent': { title: 'Check your email', body: <>If there’s an account for <strong>{email}</strong>, a reset link is on its way. It can take a few minutes, so check your spam folder too. If you signed up with Google, use “Continue with Google” instead.</> },
      updated: { title: 'Password updated', body: 'You’re signed in. Use your new password next time.' },
    }[done];
    return (
      <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
        <DialogContent className="max-w-md">
          <MailCheck className="size-8" aria-hidden />
          <DialogTitle className="text-2xl font-serif font-normal">{message.title}</DialogTitle>
          <DialogDescription className="text-base">{message.body}</DialogDescription>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={onClose}>{done === 'updated' ? 'Continue studying' : 'Done'}</Button>
            {done === 'reset-sent' && <Button variant="outline" className="min-h-11" onClick={() => setDone(null)}>Use another email</Button>}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md max-h-[95dvh] overflow-y-auto">
        <DialogTitle className="text-2xl font-serif font-normal">{copy.title}</DialogTitle>
        <DialogDescription className="text-base">{copy.desc}</DialogDescription>

        {(mode === 'signup' || mode === 'login') && (
          <>
            <Button variant="outline" className="min-h-11 w-full" disabled={busy} onClick={() => run(signInWithGoogle)}>
              <GoogleIcon /> Continue with Google
            </Button>
            <p className="text-center text-sm text-muted-foreground">or use your email</p>
          </>
        )}

        <form onSubmit={submit} className="space-y-4">
          {mode !== 'reset' && (
            <Field id="auth-email" label="Email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
          )}
          {mode !== 'forgot' && (
            <Field id="auth-password" label={mode === 'reset' ? 'New password' : 'Password'} type="password" required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={mode === 'login' ? undefined : 6}
              hint={mode === 'login' ? undefined : 'At least 6 characters.'}
              value={password} onChange={e => setPassword(e.target.value)} />
          )}
          {mode === 'reset' && (
            <Field id="auth-confirm" label="Repeat new password" type="password" required autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} />
          )}
          {error && (
            <p role="alert" className="flex gap-2 rounded-md border-l-4 border-rose-600 bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-foreground">
              <CircleAlert className="size-5 shrink-0" aria-hidden />{error}
            </p>
          )}
          <Button type="submit" className="min-h-11 w-full text-base" disabled={busy}>{busy ? copy.busy : copy.submit}</Button>
        </form>

        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
          {mode === 'login' && <LinkButton onClick={() => switchTo('forgot')}>Forgot your password?</LinkButton>}
          {mode === 'login' && <LinkButton onClick={() => switchTo('signup')}>Create an account</LinkButton>}
          {mode === 'signup' && <LinkButton onClick={() => switchTo('login')}>Already have an account? Log in</LinkButton>}
          {mode === 'forgot' && <LinkButton onClick={() => switchTo('login')}>Back to log in</LinkButton>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LinkButton(props) {
  return <button type="button" className="py-1.5 underline underline-offset-4 cursor-pointer" {...props} />;
}
