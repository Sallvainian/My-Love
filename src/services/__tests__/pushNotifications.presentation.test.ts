import { beforeEach, describe, expect, it, vi } from 'vitest';

const capacitor = vi.hoisted(() => ({
  isNativePlatform: vi.fn(() => true),
  isPluginAvailable: vi.fn((_name: string) => true),
}));

const presentation = vi.hoisted(() => ({
  setLoveNotesOnScreen: vi.fn((_options: { on: boolean }) => Promise.resolve()),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: capacitor,
  registerPlugin: (name: string) => (name === 'PushPresentation' ? presentation : {}),
}));
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: {} }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: {} }));
vi.mock('../../api/supabaseClient', () => ({ supabase: { rpc: vi.fn() } }));

async function freshModule() {
  vi.resetModules();
  return import('../pushNotifications');
}

describe('setLoveNotesOnScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capacitor.isNativePlatform.mockReturnValue(true);
    capacitor.isPluginAvailable.mockReturnValue(true);
    presentation.setLoveNotesOnScreen.mockResolvedValue(undefined);
  });

  it('passes the flag to the plugin in the shell, on and off', async () => {
    const { setLoveNotesOnScreen } = await freshModule();

    await setLoveNotesOnScreen(true);
    await setLoveNotesOnScreen(false);

    expect(capacitor.isPluginAvailable).toHaveBeenCalledWith('PushPresentation');
    expect(presentation.setLoveNotesOnScreen.mock.calls).toEqual([[{ on: true }], [{ on: false }]]);
  });

  it('does nothing in a browser, and logs nothing', async () => {
    capacitor.isNativePlatform.mockReturnValue(false);
    const errorLog = vi.spyOn(console, 'error');
    const { setLoveNotesOnScreen } = await freshModule();

    await setLoveNotesOnScreen(true);

    expect(presentation.setLoveNotesOnScreen).not.toHaveBeenCalled();
    expect(errorLog).not.toHaveBeenCalled();
    errorLog.mockRestore();
  });

  it('does nothing in a shell without the PushPresentation plugin, and logs nothing', async () => {
    capacitor.isPluginAvailable.mockImplementation((name: string) => name !== 'PushPresentation');
    const errorLog = vi.spyOn(console, 'error');
    const { setLoveNotesOnScreen } = await freshModule();

    await setLoveNotesOnScreen(true);

    expect(presentation.setLoveNotesOnScreen).not.toHaveBeenCalled();
    expect(errorLog).not.toHaveBeenCalled();
    errorLog.mockRestore();
  });

  it('logs a failing plugin call and resolves', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new Error('no bridge');
    presentation.setLoveNotesOnScreen.mockRejectedValueOnce(failure);
    const { setLoveNotesOnScreen } = await freshModule();

    await expect(setLoveNotesOnScreen(true)).resolves.toBeUndefined();

    expect(errorLog).toHaveBeenCalledWith(
      '[Push] Could not tell the shell which screen is up:',
      failure
    );
    errorLog.mockRestore();
  });
});
