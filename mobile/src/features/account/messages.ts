import { OFFLINE_MESSAGE } from '../../lib/offline.ts';

export type AuthError = { status: number; code?: string; message?: string };

/** The server refuses anything shorter (src/lib/auth.ts in the web app). */
export const MIN_PASSWORD = 12;

export const TOO_MANY = 'Too many attempts. Wait a minute and try again.';

export const cleanEmail = (email: string) => email.trim().toLowerCase();

const unreachable = ({ status }: AuthError) => !status || status >= 500;

/** The password was right, but the link in the email hasn't been opened yet. */
export const isUnverified = ({ code = '', message = '' }: AuthError) =>
  `${code} ${message}`.toLowerCase().includes('verif');

export function explainLogIn(error: AuthError): string {
  if (error.status === 429) return TOO_MANY;
  if (unreachable(error)) return OFFLINE_MESSAGE;
  return "That email and password don't match. Check them and try again.";
}

/** What's missing from the sign-up form, or '' when it can be sent. */
export function checkSignUp({ name, email, password }: { name: string; email: string; password: string }): string {
  if (!name.trim()) return 'Enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail(email))) return 'Enter the email address your invite went to.';
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
  return '';
}

export function explainSignUp(error: AuthError): string {
  if (error.status === 429) return TOO_MANY;
  if (unreachable(error)) return OFFLINE_MESSAGE;
  return "We couldn't create the account. Baseline+ is invite-only for now, so use the address your invite was sent to.";
}

/** For the emails with a link in them, which the server sends at most once a minute. */
export function explainEmail(error: AuthError): string {
  if (error.status === 429) return 'You can ask for one email a minute. Wait a moment and try again.';
  if (error.status === 0) return OFFLINE_MESSAGE;
  return "We couldn't send that just now. Wait a minute and try again.";
}

export function explainDelete(error: AuthError): string {
  if (error.status === 429) return TOO_MANY;
  if (error.status === 401) return 'You were logged out. Log in again to delete your account.';
  if (unreachable(error)) return "We couldn't delete your account just now. Check your connection and try again.";
  return "That password isn't right. Check it and try again.";
}

/** For the settings that save in one tap, such as the name. */
export function explainSave(error: AuthError): string {
  if (error.status === 429) return TOO_MANY;
  if (error.status === 401) return 'You were logged out. Log in again to change this.';
  if (error.status === 0) return OFFLINE_MESSAGE;
  return "We couldn't save that just now. Please try again.";
}

/** For checking the password again before a change to the account. */
export function explainConfirm(error: AuthError): string {
  if (error.status === 429) return TOO_MANY;
  if (unreachable(error)) return OFFLINE_MESSAGE;
  return "That password isn't right. Check it and try again.";
}

export function explainPasswordChange(error: AuthError): string {
  if (error.status === 401) return 'You were logged out. Log in again to change your password.';
  if (error.status === 429 || unreachable(error) || error.code === 'INVALID_PASSWORD') return explainConfirm(error);
  return "We couldn't change your password. Check your current one and try again.";
}
