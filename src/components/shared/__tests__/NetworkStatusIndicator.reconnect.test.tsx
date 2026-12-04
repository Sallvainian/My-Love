/**
 * NetworkStatusIndicator when the connection returns (SHELL-33): the words the
 * strip reads while it reconnects, and the 1.5 seconds it stays before it goes.
 *
 * The real component on the real `useNetworkStatus` (`kitSurfaces.test.tsx`
 * mocks the hook, so it cannot show either). The connection is the browser's
 * own: `navigator.onLine` is stubbed and the window's `online` event is
 * dispatched, in that order, as a browser does. The hook reads `navigator.onLine`
 * again when its wait ends, so a stub left at false would put the strip back to
 * "Offline".
 *
 * Only `setTimeout` and `clearTimeout` are faked; nothing here drives
 * user-event. The waits are typed as numbers, never read from the hook's
 * constant, so a changed wait fails.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { NetworkStatusIndicator } from '../NetworkStatusIndicator';

vi.mock('../../../utils/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

let onLine: MockInstance<() => boolean>;

const indicator = () => screen.queryByTestId('network-status-indicator');

/** The strip as shown with no connection: the state every test starts from. */
function renderOffline() {
  render(<NetworkStatusIndicator showOnlyWhenOffline />);
  expect(indicator(), 'premise: the strip shows offline').toHaveAttribute('data-status', 'offline');
  expect(screen.getByTestId('network-status-label')).toHaveTextContent(/^Offline$/);
}

/** The connection returns: the browser reports online, then fires `online`. */
function reconnect() {
  onLine.mockReturnValue(true);
  act(() => {
    window.dispatchEvent(new Event('online'));
  });
}

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('NetworkStatusIndicator on reconnect', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('reads "Connecting..." and "Reconnecting to the network..." when the connection returns', () => {
    renderOffline();

    reconnect();

    expect(indicator()).toHaveAttribute('data-status', 'connecting');
    const banner = screen.getByTestId('network-status-banner');
    expect(within(banner).getByTestId('network-status-label').textContent).toBe('Connecting...');
    expect(within(banner).getByText('Reconnecting to the network...')).toBeInTheDocument();
    // Nothing else is written on the strip: the two texts are all of it.
    expect(banner.textContent).toBe('Connecting...Reconnecting to the network...');
  });

  it('keeps the reconnecting strip for 1.5 seconds: shown at 1,499 ms, gone at 1,500 ms', () => {
    renderOffline();
    reconnect();
    expect(indicator(), 'premise: the strip is reconnecting').toHaveAttribute(
      'data-status',
      'connecting'
    );

    advance(1499);

    expect(indicator()).toHaveAttribute('data-status', 'connecting');
    expect(screen.getByTestId('network-status-label').textContent).toBe('Connecting...');

    advance(1);

    expect(indicator()).not.toBeInTheDocument();
    expect(screen.queryByTestId('network-status-banner')).not.toBeInTheDocument();
  });
});
