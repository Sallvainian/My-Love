/**
 * The native shell's live-update file is named for the Capacitor major the web
 * code is built against, and the same name is typed in four places: the web
 * code that asks for it, the script that writes it, the deploy's health check
 * and the simulator driver. A live update swaps only the web code, so a shell
 * whose native code is an older Capacitor must never be handed this build: it
 * asks for the file its own web code names, which no deploy publishes any more.
 *
 * So a Capacitor major upgrade that forgets to rename the file fails here, and
 * so does a rename that misses one of the four places.
 *
 * The same upgrade must raise the app's build number. A shell installed over an
 * older one keeps the older one's data, the web build it had downloaded
 * included, and the updater plugin starts that build again unless the app's
 * build number has changed (`resetWhenUpdate`). Left running, that older web
 * code would ask for its own file for ever.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import capacitorConfig from '../../../capacitor.config';
import { LIVE_UPDATE_FILE } from '../../../src/services/nativeUpdates';

/** The major of an installed package, from its own package.json. */
function installedMajor(name: string): number {
  const { version } = JSON.parse(
    readFileSync(`node_modules/${name}/package.json`, 'utf8')
  ) as { version: string };
  return Number(version.split('.')[0]);
}

describe('the live-update file', () => {
  it('is named for the installed Capacitor major', () => {
    expect(LIVE_UPDATE_FILE).toBe(`latest-capacitor-${installedMajor('@capacitor/core')}.json`);
  });

  it('is the native runtime and every plugin with native code at that same major', () => {
    const major = installedMajor('@capacitor/core');
    const native = [
      '@capacitor/ios',
      '@capacitor/haptics',
      '@capacitor/local-notifications',
      '@capacitor/push-notifications',
      '@capgo/capacitor-updater',
    ];

    expect(native.map((name) => [name, installedMajor(name)])).toEqual(
      native.map((name) => [name, major])
    );
  });

  it("comes with a build number whose first part is that major, in both of the project's configurations", () => {
    const project = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
    const firstParts = [...project.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map((m) =>
      Number(m[1].replace(/"/g, '').split('.')[0])
    );
    const major = installedMajor('@capacitor/core');

    expect(firstParts).toEqual([major, major]);
  });

  it('is downloaded whatever its version reads as: the plugin does not compare it with the app version', () => {
    expect(capacitorConfig.plugins?.CapacitorUpdater?.builtinMinimum).toBe(false);
  });

  it('is the file scripts/package-live-update.sh writes', () => {
    const script = readFileSync('scripts/package-live-update.sh', 'utf8');

    expect(script.match(/^LATEST_FILE="([^"]+)"$/m)?.[1]).toBe(LIVE_UPDATE_FILE);
    expect(script).toContain('cat > "$DIST/updates/$LATEST_FILE" <<EOF');
  });

  it("is the file deploy.yml's health check asks the live site for", () => {
    const workflow = readFileSync('.github/workflows/deploy.yml', 'utf8');
    const asked = [...workflow.matchAll(/\$\{DEPLOYMENT_URL\}updates\/([^"\s]+)/g)].map((m) => m[1]);

    expect(asked).toEqual([LIVE_UPDATE_FILE]);
  });

  it('is the file the simulator driver builds, serves and waits for', () => {
    const driver = readFileSync('scripts/sim-driver/sim', 'utf8');

    expect(driver.match(/^UPDATE_FILE=(\S+)$/m)?.[1]).toBe(LIVE_UPDATE_FILE);
    // Every other address under updates/ is built from that one variable
    const typed = [...driver.matchAll(/\/updates\/([^\s"');]+)/g)].map((m) => m[1]);
    expect(typed.filter((name) => name !== '$UPDATE_FILE' && name !== '*')).toEqual([]);
  });
});
