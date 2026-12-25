import { createClient } from '@supabase/supabase-js';

// Password-recovery links return here with their result in the URL hash. Read it
// before the client is created, because the client clears the hash.
const hash = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.hash.slice(1));
export const authRedirect = {
  recovery: hash.get('type') === 'recovery' && !hash.get('error'),
  error: hash.get('error') ? (hash.get('error_description') || hash.get('error')) : null,
};

export const supabase = createClient(
  'https://ciafqlimavxoenxljvrh.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNpYWZxbGltYXZ4b2VueGxqdnJoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4OTA2MjIsImV4cCI6MjA5NTQ2NjYyMn0.Zsrk5o6ilEKgHJSNQpcZoHlB6RJRIhYEWqD_00DhA5g',
  { auth: { flowType: 'implicit' } },
);
