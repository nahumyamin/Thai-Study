// Turns auth errors into something a learner can act on.
export function friendlyAuthError(error) {
  const msg = typeof error === 'string' ? error : error?.message ?? '';
  const has = (...parts) => parts.some(p => msg.toLowerCase().includes(p));
  if (has('failed to fetch', 'load failed', 'networkerror', 'fetch failed')) return 'Can’t reach the server. Check your connection and try again.';
  if (has('invalid login credentials')) return 'Incorrect email or password. You can reset your password below.';
  if (has('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link.';
  if (has('already registered')) return 'An account with this email already exists. Log in, or reset your password.';
  if (has('should be different')) return 'Choose a password you haven’t used for this account before.';
  if (has('password should')) return 'Use a password with at least 6 characters.';
  if (has('unable to validate', 'invalid format', 'is invalid')) return 'Please check the email address.';
  if (has('rate limit', 'security purposes', 'too many')) return 'Too many attempts. Wait a minute, then try again.';
  if (has('expired', 'otp', 'session missing')) return 'This link has expired or was already used. Request a new one.';
  return msg || 'Something went wrong. Please try again.';
}
