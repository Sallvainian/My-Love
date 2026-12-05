import { LazyMotion, domAnimation } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { Capacitor } from '@capacitor/core';
import { ErrorBoundary } from './components/ErrorBoundary/ErrorBoundary';
import { NewerVersionToast } from './components/shared/NewerVersionToast';
import { UpdateConfirmDialog } from './components/shared/UpdateConfirmDialog';
import { UpdateToast } from './components/shared/UpdateToast';
import './index.css';
import { startNativeUpdates } from './services/nativeUpdates';
import { startWebUpdates } from './services/webUpdates';
import { markNativeShell } from './utils/nativeShell';
import { logger } from './utils/logger';

// Before the first paint, so the shell never shows a scroll bar.
markNativeShell(document.documentElement);

// The native shell updates through nativeUpdates.ts instead: service workers
// do not run on its capacitor:// origin, and its files ship inside the app.
if (Capacitor.isNativePlatform()) {
  void startNativeUpdates();
} else if (import.meta.env.PROD) {
  // Only registered in production to prevent stale code issues in development.
  // A new worker waits and never reloads this page; see services/webUpdates.ts.
  startWebUpdates(import.meta.url);
} else if ('serviceWorker' in navigator) {
  // In development: Unregister ALL service workers to prevent stale code
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      logger.debug('[Dev] Unregistering service worker:', registration.scope);
      registration.unregister();
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LazyMotion features={domAnimation}>
      <ErrorBoundary>
        <App />
        {/* Outside App so they show on every screen, sign-in included. */}
        <UpdateToast />
        <UpdateConfirmDialog />
        <NewerVersionToast />
      </ErrorBoundary>
    </LazyMotion>
  </StrictMode>
);
