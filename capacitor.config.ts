import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Permanent. The app's on-device storage is keyed to this id, so changing it
  // strands every installed copy's IndexedDB and localStorage, the same way
  // renaming the Worker in wrangler.jsonc would for the website.
  appId: 'dev.sallvain.mylove',
  appName: 'My Love',
  webDir: 'dist',
  plugins: {
    // With the app in front, a shell built before story 13.2 shows a push badge-only
    // from this value: no banner, no sound, but the badge still sets. Unset, the
    // plugin's willPresent returns no options, so iOS shows nothing and sets no
    // badge in front. A shell with the PushPresentation plugin
    // (ios/App/App/PushPresentation.swift) decides each push itself and ignores
    // this value; leave it, so an older shell and a wrapper-less path keep today's
    // behaviour.
    PushNotifications: {
      presentationOptions: ['badge'],
    },
    // Updates come from the Cloudflare site, not Capgo's cloud:
    // src/services/nativeUpdates.ts checks updates/latest-capacitor-9.json and downloads
    // the bundle that scripts/package-live-update.sh published.
    CapacitorUpdater: {
      autoUpdate: false,
      // Off: by default the plugin reports device ids, crashes and JavaScript
      // errors to plugin.capgo.app, a service this app has no account with.
      statsUrl: '',
      // Off: on, the plugin refuses a build whose version reads lower than the
      // app's 1.0. A build's version here is its commit id, not a number that
      // follows the app's, and an id such as 0cd5233e reads as 0.0.0. The
      // plugin's default was off before version 9.
      builtinMinimum: false,
    },
  },
};

export default config;
