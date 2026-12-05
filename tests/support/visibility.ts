/**
 * Sets `document.visibilityState` and fires the `visibilitychange` the browser
 * fires with it, for unit tests of code that reacts to the app going to the
 * background or coming back to the front. The property is defined configurable,
 * so a test can restore the original descriptor afterwards.
 */
export function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}
