import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlaywrightTestConfig } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Inspect configuration without running local infrastructure probes or tests.
vi.mock('child_process', () => {
  const execSync = () => { throw new Error('Infrastructure probes disabled in config test'); };
  return { execSync, default: { execSync } };
});
// The config holds a run number as it loads. A unit test must neither take a
// real run's number nor depend on which ones are free.
const runNumber = vi.hoisted(() => ({ held: 0 }));
vi.mock('../../support/auth/run-lock', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../support/auth/run-lock')>()),
  holdRunNumber: async () => runNumber.held,
}));
vi.mock('@playwright/test', () => ({
  defineConfig: (config: unknown) => config,
  devices: { 'Desktop Chrome': {} },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  runNumber.held = 0;
});

const BASE_REPORTERS = [
  ['html', { outputFolder: 'playwright-report' }],
  ['junit', { outputFile: 'test-results/junit.xml' }],
  ['list'],
  ['./tests/support/reporters/failure-summary-reporter.ts'],
];

/**
 * GitHub Actions run ids the e2e shard-count comment in
 * `.github/workflows/test.yml` cites as its evidence: the run whose timings
 * justify 4 shards, the 2-shard run it was measured against, and the two
 * runs behind the earlier 2-shard choice. The comment must keep them all, so
 * the choice stays checkable.
 */
const SHARD_MEASUREMENT_RUN_ID = '41398404930';
const TWO_SHARD_COMPARISON_RUN_ID = '41394367324';
const EARLIER_TWO_SHARD_RUN_ID = '35056348791';
const HISTORICAL_BASELINE_RUN_ID = '32279178457';

// Each re-import of playwright.config.ts takes 0.6-0.95 s and hit the 5 s default under shuffled full-suite load.
const CONFIG_IMPORT_TIMEOUT_MS = 20_000;

describe('Playwright shard reporting', () => {
  it.each([
    [undefined, BASE_REPORTERS],
    ['0', BASE_REPORTERS],
    ['1', [...BASE_REPORTERS, ['blob']]],
  ])('enables blobs only with explicit opt-in %s', async (flag, expectedReporters) => {
    vi.stubEnv('CI', 'true');
    vi.stubEnv('E2E_BLOB_REPORT', flag);
    // The Playwright config is outside tsconfig.test's composite file list.
    // Load it through Vitest while keeping the infrastructure mocks in effect.
    const { default: config } = await vi.importActual<{ default: PlaywrightTestConfig }>(
      '../../../playwright.config.ts'
    );

    expect(config.reporter).toEqual(expectedReporters);
  }, CONFIG_IMPORT_TIMEOUT_MS);

  it.each([
    [0, 'http://localhost:5173', 'npx vite --mode test --port 5173 --strictPort'],
    [2, 'http://localhost:5175', 'npx vite --mode test --port 5175 --strictPort'],
  ])(
    'serves and opens the app on the port of the run number it holds (run %i), reusing no server',
    async (run, url, command) => {
      runNumber.held = run;
      vi.stubEnv('CI', undefined);
      vi.stubEnv('BASE_URL', undefined);
      const { default: config } = await vi.importActual<{ default: PlaywrightTestConfig }>(
        '../../../playwright.config.ts'
      );

      expect(config.use?.baseURL).toBe(url);
      expect(config.webServer).toMatchObject({ command, url, reuseExistingServer: false });
    },
    CONFIG_IMPORT_TIMEOUT_MS
  );

  const readWorkflow = () => readFileSync('.github/workflows/test.yml', 'utf8');
  /** The body of one top-level job in test.yml, or '' when it is missing. */
  const workflowJob = (name: string) =>
    readWorkflow().split(`\n  ${name}:\n`)[1]?.split(/\n {2}[\w-]+:\n/)[0] ?? '';

  it('e2e-tests: each of the 4 shards writes a blob report and uploads it under its shard name', () => {
    const shards = workflowJob('e2e-tests');

    expect(shards).toContain('name: E2E (Shard ${{ matrix.shard }}/4)');
    expect(shards).toMatch(/shard: \[1, 2, 3, 4\]/);
    expect(shards).toMatch(
      /E2E_BLOB_REPORT: '1'\s+run: npx playwright test --project=chromium --shard=\$\{\{ matrix\.shard \}\}\/4/
    );
    expect(shards).toContain('name: e2e-blob-report-shard-${{ matrix.shard }}');
    expect(shards).toMatch(/path: blob-report\/\s+if-no-files-found: error\s+retention-days: 30/);
  });

  it('e2e-tests: the shard-count comment cites its measurement runs', () => {
    const shards = workflowJob('e2e-tests');

    expect(shards).toContain(SHARD_MEASUREMENT_RUN_ID);
    expect(shards).toContain(TWO_SHARD_COMPARISON_RUN_ID);
    expect(shards).toContain(EARLIER_TWO_SHARD_RUN_ID);
    expect(shards).toContain(HISTORICAL_BASELINE_RUN_ID);
  });

  it('merge-reports: downloads every shard blob, requires all 4, and uploads the merged HTML report', () => {
    const merge = workflowJob('merge-reports');

    expect(merge).toMatch(/pattern: e2e-blob-report-shard-\*\s+path: all-blob-reports\/\s+merge-multiple: true/);
    expect(merge).toContain('run: npm ci');
    expect(merge).toContain('reports=(all-blob-reports/*.zip)');
    expect(merge).toContain('if (( ${#reports[@]} != 4 )); then');
    expect(merge).toMatch(/Expected 4 shard blob reports[\s\S]+exit 1/);
    expect(merge).toMatch(/^ {10}npx playwright merge-reports --reporter=html all-blob-reports\/\s*$/m);
    expect(merge).not.toContain('Merge skipped');
    expect(merge).toMatch(/path: playwright-report\/\s+if-no-files-found: error/);
  });

  it('burn-in: runs its own 3-shard matrix without blob reports', () => {
    const burnIn = workflowJob('burn-in');

    expect(burnIn).toMatch(/shard: \[1, 2, 3\]/);
    expect(burnIn).not.toContain('E2E_BLOB_REPORT');
  });

  it('burn-in: 3 passes on a PR and 10 on the nightly run, retries off, and a failed pass uploads its test names', () => {
    const burnIn = workflowJob('burn-in');
    const nightly = "github.event_name == 'schedule' || inputs.nightly_burn_in";

    expect(readWorkflow()).toContain("- cron: '0 2 * * *'");
    // The scheduled night shares its group with nothing, a dispatch included.
    expect(readWorkflow()).toContain(
      "group: tests-${{ github.event_name == 'schedule' && 'nightly' || inputs.nightly_burn_in && format('nightly-dispatch-{0}', github.ref) || github.ref }}"
    );
    expect(burnIn).toContain(`timeout-minutes: \${{ (${nightly}) && 150 || 30 }}`);
    expect(burnIn).toContain(`PASSES: \${{ (${nightly}) && 10 || 3 }}`);
    expect(burnIn).toContain('for i in $(seq 1 "$PASSES"); do');
    expect(burnIn).toContain(
      'npx playwright test --project=chromium --retries=0 $SPECS || exit 1'
    );
    expect(burnIn).toMatch(
      /name: burn-in-failed-tests-shard-\$\{\{ matrix\.shard \}\}\s+path: failures-ai\.md/
    );
  });

  it('burn-in-report: only a failed nightly burn-in opens or updates the issue', () => {
    const report = workflowJob('burn-in-report');

    expect(report).toMatch(
      /if: >-\s+always\(\) && needs\.burn-in\.result == 'failure' &&\s+\(github\.event_name == 'schedule' \|\| inputs\.nightly_burn_in\)/
    );
    expect(report).toContain('issues: write');
    expect(report).toMatch(/pattern: burn-in-failed-tests-shard-\*\s+path: failed-tests\//);
    expect(report).toContain('run: scripts/report-nightly-burn-in.sh failed-tests');
  });

  it('test.yml no longer references the removed scripture specs', () => {
    const workflow = readWorkflow();

    expect(workflow).toContain('\n  e2e-tests:\n');
    expect(workflow).not.toContain('scripture-reflection-2.2-errors');
    expect(workflow).not.toContain('scripture-stats');
  });

  it('pins CI workers to 2, whatever PLAYWRIGHT_WORKERS says, and drops the scripture shard-block comment', async () => {
    vi.stubEnv('CI', 'true');
    vi.stubEnv('PLAYWRIGHT_WORKERS', '6');
    vi.stubEnv('PLAYWRIGHT_RUN_WORKERS', undefined);
    const { default: config } = await vi.importActual<{ default: PlaywrightTestConfig }>(
      '../../../playwright.config.ts'
    );
    const source = readFileSync('playwright.config.ts', 'utf8');
    expect(source).not.toContain('scripture specs sort');
    // The pin moved out of the config's text into holdRunWorkers (run-lock.ts),
    // so it is checked by what the config ends up with, not by its wording.
    expect(config.workers).toBe(2);
  }, CONFIG_IMPORT_TIMEOUT_MS);

  it('takes its worker count from PLAYWRIGHT_WORKERS outside CI', async () => {
    vi.stubEnv('CI', undefined);
    vi.stubEnv('PLAYWRIGHT_WORKERS', '3');
    vi.stubEnv('PLAYWRIGHT_RUN_WORKERS', undefined);
    const { default: config } = await vi.importActual<{ default: PlaywrightTestConfig }>(
      '../../../playwright.config.ts'
    );
    expect(config.workers).toBe(3);
  }, CONFIG_IMPORT_TIMEOUT_MS);
});
