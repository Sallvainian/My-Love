/**
 * Mounts the real sign-in screen (`LoginScreen`) in a browser, in the one state a browser never
 * reaches through the app (DW-659): "Continue with Google" has signed the person in and this
 * screen is still up, held by App's sign-in wait (`signingIn`).
 *
 * On the website the Google button leaves the page for Google, and the return lands on the
 * auth-loading screen. Only the iPhone app's sign-in sheet (`signInWithGoogleNative`) comes back
 * to this screen already signed in: App raises `signingIn` at the SIGNED_IN notification and the
 * call then resolves null. This harness replaces the one SDK call the website's
 * `signInWithGoogle` makes with an answer that does the same two things at once and never
 * leaves the page. The screen and `signInWithGoogle` are the production ones.
 */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { supabase } from '../../../src/api/supabaseClient';
import { LoginScreen } from '../../../src/components/LoginScreen/LoginScreen';
import '../../../src/index.css';

declare global {
  interface Window {
    __loginGoogleWaitError?: string;
  }
}

function mount(): void {
  const container = document.getElementById('root');
  if (!container) throw new Error('Harness has no root element');
  const root = createRoot(container);
  const draw = (signingIn: boolean) => root.render(createElement(LoginScreen, { signingIn }));

  supabase.auth.signInWithOAuth = async () => {
    // What App does when SIGNED_IN arrives while the login screen is up.
    draw(true);
    return { data: { provider: 'google', url: '' }, error: null };
  };

  draw(false);
}

try {
  mount();
} catch (error: unknown) {
  window.__loginGoogleWaitError = error instanceof Error ? error.message : String(error);
}
