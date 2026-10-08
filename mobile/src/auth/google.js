// Sign in with Google. Off unless EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is set at
// build time (the OAuth "Web application" client ID; the server accepts
// tokens for the same ID, GOOGLE_CLIENT_IDS). Android also needs an "Android"
// OAuth client with the package name and the signing certificate's SHA-1.
// The account sheet comes from Credential Manager (modules/google-id).
import { googleIdAvailable, signInWithGoogle, signOutOfGoogle } from '../../modules/google-id';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
export const googleSignInEnabled = !!WEB_CLIENT_ID && googleIdAvailable;

/** The Google ID token of the account the user picks, or null if they cancel. */
export const googleIdToken = () => signInWithGoogle(WEB_CLIENT_ID);

/** Forgets the chosen Google account (the next sign-in asks again). */
export async function googleSignOut() {
  if (!googleSignInEnabled) return;
  await signOutOfGoogle().catch(() => {});
}
