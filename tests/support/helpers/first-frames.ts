/**
 * Records what every animation frame shows while Love Notes opens, so a spec
 * can prove the notes are on screen, fully visible and in place, from the first
 * frame after the action (backlog bug 9).
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * `installFirstFrames` adds an init script, so call it before the page's first
 * navigation. `startFrames` starts a recording before the action (the tap,
 * the Back press), and the recorder notes when that action's event (a click,
 * a `popstate`) arrives; a reload is recorded with `startFramesOnNextLoad`,
 * from the new document's start. Each frame is sampled as it is about to be
 * painted: after the frame's `requestAnimationFrame` callbacks and layout, and
 * after the page's own `ResizeObserver` callbacks, in which react-virtuoso
 * moves its scroll position when a row has changed height (`sampleFrame`).
 * Each frame holds:
 *  - whether the Love Notes view and the dock are in the page;
 *  - the start-up screen showing, if any (`auth-loading-screen`,
 *    `app-data-loading-screen`);
 *  - the dock Daily button's flame colour, the sign-in button's text and the
 *    Settings Profile and Partner rows' names (story 16.3);
 *  - the state of Daily's streak chip and of the Partner page's streak card, the
 *    state of every week-row slot marked as today (story 16.4), and every slot
 *    of each streak week row drawn, with which one is today;
 *  - whether any spinner (`.animate-spin`) is visible: one drawn under the
 *    stand-in, which is opaque over the whole thread, is not;
 *  - the partner's name in the partner row and the row's height;
 *  - every note (`love-note-message`) in the thread's view, with its caption,
 *    top, computed opacity and transform, and whether it is drawn.
 *    react-virtuoso keeps its list `visibility: hidden` while it places it at
 *    the opening note, and Love Notes draws the same rows meanwhile in
 *    `ThreadStandIn`'s closed shadow root, which the init script lets the
 *    recorder read (and no locator: the stand-in's copies stay out of every
 *    spec's queries). A note playing its entrance (fade and rise,
 *    `LoveNoteMessage`) reads opacity below 1 or a translate; one that starts
 *    it inside the hidden list is caught too, since how much of it shows once
 *    the list is drawn depends on the display's frame rate. Each note also
 *    carries its row's height and the state of its picture (`FrameNote.picture`);
 *  - every Photos tile (`photo-grid-item`) in view, with its caption, the state
 *    of its image (`FrameTile.image`) and the `<img>`'s computed opacity, and
 *    whether the gallery's grid or its skeleton is drawn (story 15.4).
 */
import type { Page } from '@playwright/test';
import { expect } from '../merged-fixtures';

/**
 * The state of a note's picture in one frame: `shown` (an `<img>` that is
 * complete and has a natural size), `pending` (an `<img>` not loaded yet),
 * `loading` or `error` (the boxes that stand in for it), or null when the note
 * has none of these, a text note or a picture note whose row has not drawn one.
 */
export type NotePicture = 'shown' | 'pending' | 'loading' | 'error' | null;

/** One note in view in one frame. */
export interface FrameNote {
  text: string;
  /** The caption: "<sender> · <time>" */
  caption: string;
  /** Drawn: not inside react-virtuoso's hidden list */
  drawn: boolean;
  /** From the stand-in rather than Virtuoso's list */
  standIn: boolean;
  top: number;
  /** The note's row height, in CSS px */
  height: number;
  picture: NotePicture;
  opacity: number;
  transform: string;
}

/**
 * The state of a Photos tile's image in one frame: `shown` (an `<img>` that is
 * complete and has a natural size), `pending` (an `<img>` not loaded yet, or
 * with no source), `loading` or `not-saved` (the boxes that stand in for it),
 * or null when the tile has none of these.
 */
export type TileImage = 'shown' | 'pending' | 'loading' | 'not-saved' | null;

/** One Photos tile in view in one frame. */
export interface FrameTile {
  /** The tile's aria-label: its photo's caption */
  caption: string;
  image: TileImage;
  /** The `<img>`'s computed opacity, or null when the tile has none */
  opacity: number | null;
  /** The owner badge's initial (`photo-grid-item-owner-initial`), or null when the tile has none */
  initial: string | null;
}

/** What one animation frame showed. */
export interface Frame {
  /** `performance.now()` at the frame */
  t: number;
  view: boolean;
  dock: boolean;
  loadingScreen: string | null;
  spinner: boolean;
  partnerName: string | null;
  partnerRowHeight: number | null;
  notes: FrameNote[];
  /** Every Photos tile in view */
  tiles: FrameTile[];
  /** The Photos grid (`photo-gallery-grid`) is drawn */
  photoGrid: boolean;
  /** The Photos skeleton (`photo-gallery-skeleton`) is drawn */
  photoSkeleton: boolean;
  /** The Photos subtitle's text (`photo-gallery-subtitle`), or null when it is not in the page */
  photoSubtitle: string | null;
  /** The `watch` test ids given to `installFirstFrames` that are drawn in this frame */
  present: string[];
  /** The dock Daily button's `data-flame` (`nav-daily`), or null when it has none or is not in the page (story 16.3) */
  dockFlame: string | null;
  /** The sign-in button's trimmed text (`submit-button`), or null when the login screen is not in the page */
  submitText: string | null;
  /** The Settings Profile row's `aria-label`, "Profile, <name>" (`settings-profile-row`): '' while the row shows no value, null when it is not in the page */
  profileRow: string | null;
  /** The Settings Partner row's `aria-label`, "Partner, <name>" (`settings-partner-row`): '' while the row shows no value, null when it is not in the page */
  partnerRow: string | null;
  /** Daily's streak chip `data-state` (`daily-streak-chip`): grey, orange or blue, or null when it is not in the page (story 16.4) */
  streakChip: string | null;
  /** The Partner page's streak card `data-state` (`partner-streak-card`), or null when it is not in the page */
  streakCard: string | null;
  /** The `data-state` of every week-row slot marked as today (`daily-streak-day`, `partner-streak-day` with `data-today`) */
  todayFlames: string[];
  /**
   * Every streak week row in the page (`daily-streak-week`, `partner-streak-week`), each as
   * its slots' `data-state` in the row's order, with `*` after the state of a slot
   * marked as today: `['open', 'done', 'open*', 'upcoming', ...]`
   */
  weekRows: string[][];
}

/** What a recording holds: its frames and when the action's event arrived. */
export interface Recording {
  frames: Frame[];
  /** `performance.now()` of the first click or `popstate` after the start, or null */
  actionAt: number | null;
}

interface FirstFramesApi {
  start: () => void;
  stop: () => Recording;
}

declare global {
  interface Window {
    __firstFrames?: FirstFramesApi;
  }
  interface Element {
    /** A closed shadow root this element hosts, kept by the recorder's init script */
    __e2eClosedShadow?: ShadowRoot;
  }
}

/** The sessionStorage key that starts the recording when the next document loads. */
const ON_LOAD_KEY = 'e2e-first-frames-on-load';

/** At most this many frames are kept per recording (about 30 s at 60 fps). */
const MAX_FRAMES = 1800;

/** How many elements deep the recorder's probe is nested (`frameProbe`). */
const PROBE_DEPTH = 256;

/**
 * Install the recorder in every document this page loads. `watch`: test ids
 * each frame reports in `present` when an element carrying one is drawn
 * (in the page, with a size), for a spec that follows screens other than
 * Love Notes.
 */
export async function installFirstFrames(
  page: Page,
  options: { watch?: string[] } = {}
): Promise<void> {
  await page.addInitScript(
    ({ onLoadKey, maxFrames, probeDepth, watch }) => {
      if (window.__firstFrames) return;
      // Keep each closed shadow root on its host, for the recorder alone
      const attachShadow = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function (init: ShadowRootInit) {
        const root = attachShadow.call(this, init);
        if (init.mode === 'closed') this.__e2eClosedShadow = root;
        return root;
      };
      let recording = false;
      let frames: Frame[] = [];
      let actionAt: number | null = null;
      const onAction = () => {
        if (recording && actionAt === null) actionAt = performance.now();
      };
      window.addEventListener('click', onAction, true);
      window.addEventListener('popstate', onAction, true);
      const inView = (el: Element, area: DOMRect) => {
        const rect = el.getBoundingClientRect();
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          rect.bottom > area.top &&
          rect.top < area.bottom &&
          rect.right > area.left &&
          rect.left < area.right
        );
      };
      /** The page and every stand-in's shadow root, for querying */
      const scopes = (): ParentNode[] => [
        document,
        ...[...document.querySelectorAll('[data-thread-stand-in]')].flatMap((host) =>
          host.__e2eClosedShadow ? [host.__e2eClosedShadow] : []
        ),
      ];
      /** A page element drawn under a stand-in (opaque, over the whole thread) */
      const underStandIn = (el: Element) => {
        const rect = el.getBoundingClientRect();
        return [...document.querySelectorAll('[data-thread-stand-in]')].some((host) => {
          if (!host.__e2eClosedShadow?.childElementCount || host.contains(el)) return false;
          const cover = host.getBoundingClientRect();
          return (
            rect.top >= cover.top &&
            rect.bottom <= cover.bottom &&
            rect.left >= cover.left &&
            rect.right <= cover.right
          );
        });
      };
      const pictureOf = (el: Element): NotePicture => {
        if (el.querySelector('[data-testid="love-note-image-error"]')) return 'error';
        if (el.querySelector('[data-testid="love-note-image-loading"]')) return 'loading';
        const img = el.querySelector('img');
        if (!img) return null;
        return img.complete && img.naturalWidth > 0 ? 'shown' : 'pending';
      };
      const tileImageOf = (el: Element): TileImage => {
        if (el.querySelector('[data-testid="photo-grid-item-not-saved"]')) return 'not-saved';
        if (el.querySelector('[data-testid="photo-grid-item-loading"]')) return 'loading';
        const img = el.querySelector('[data-testid="photo-grid-item-image"]');
        if (!(img instanceof HTMLImageElement)) return null;
        return img.getAttribute('src') && img.complete && img.naturalWidth > 0
          ? 'shown'
          : 'pending';
      };
      const drawn = (selector: string) =>
        [...document.querySelectorAll(selector)].some((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
      /** A row's `aria-label`, '' when the row is in the page with no value, null when it is not */
      const rowName = (testId: string) => {
        const row = document.querySelector(`[data-testid="${testId}"]`);
        return row ? (row.getAttribute('aria-label') ?? '') : null;
      };
      const sample = (): Frame => {
        const screen = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
        const view = document.querySelector('[data-testid="love-notes-view"]');
        const scroller = view?.querySelector('[data-testid="virtualized-list"]');
        const area = scroller ? scroller.getBoundingClientRect() : screen;
        const notes = view
          ? scopes().flatMap((scope) =>
              [...scope.querySelectorAll('[data-testid="love-note-message"]')]
                .filter((el) => inView(el, area))
                .map((el) => {
                  const style = getComputedStyle(el);
                  return {
                    text: el.querySelector('[data-testid="love-note-text"]')?.textContent ?? '',
                    caption:
                      el.querySelector('[data-testid="love-note-caption"]')?.textContent ?? '',
                    drawn: style.visibility === 'visible',
                    standIn: scope !== document,
                    top: Math.round(el.getBoundingClientRect().top * 10) / 10,
                    height: Math.round(el.getBoundingClientRect().height * 10) / 10,
                    picture: pictureOf(el),
                    opacity: Number(style.opacity),
                    transform: style.transform,
                  };
                })
            )
          : [];
        const loadingScreen =
          ['auth-loading-screen', 'app-data-loading-screen'].find((id) =>
            document.querySelector(`[data-testid="${id}"]`)
          ) ?? null;
        const partnerRow = view?.querySelector('[data-testid="notes-partner-row"]');
        return {
          t: performance.now(),
          view: !!view,
          dock: !!document.querySelector('[data-testid="nav-dock"]'),
          loadingScreen,
          spinner: scopes().some((scope) =>
            [...scope.querySelectorAll('.animate-spin')].some(
              (el) =>
                inView(el, screen) &&
                getComputedStyle(el).visibility === 'visible' &&
                (scope !== document || !underStandIn(el))
            )
          ),
          partnerName:
            view?.querySelector('[data-testid="notes-partner-name"]')?.textContent ?? null,
          partnerRowHeight: partnerRow ? partnerRow.getBoundingClientRect().height : null,
          notes,
          tiles: [...document.querySelectorAll('[data-testid="photo-grid-item"]')]
            .filter((el) => inView(el, screen))
            .map((el) => {
              const img = el.querySelector('[data-testid="photo-grid-item-image"]');
              return {
                caption: el.getAttribute('aria-label') ?? '',
                image: tileImageOf(el),
                opacity: img ? Number(getComputedStyle(img).opacity) : null,
                initial:
                  el.querySelector('[data-testid="photo-grid-item-owner-initial"]')?.textContent ??
                  null,
              };
            }),
          photoGrid: drawn('[data-testid="photo-gallery-grid"]'),
          photoSkeleton: drawn('[data-testid="photo-gallery-skeleton"]'),
          photoSubtitle:
            document.querySelector('[data-testid="photo-gallery-subtitle"]')?.textContent ?? null,
          present: watch.filter((id) =>
            [...document.querySelectorAll(`[data-testid="${id}"]`)].some((el) => {
              const rect = el.getBoundingClientRect();
              return rect.width > 0 && rect.height > 0;
            })
          ),
          dockFlame:
            document.querySelector('[data-testid="nav-daily"]')?.getAttribute('data-flame') ??
            null,
          submitText:
            document.querySelector('[data-testid="submit-button"]')?.textContent?.trim() ?? null,
          profileRow: rowName('settings-profile-row'),
          partnerRow: rowName('settings-partner-row'),
          streakChip:
            document
              .querySelector('[data-testid="daily-streak-chip"]')
              ?.getAttribute('data-state') ?? null,
          streakCard:
            document
              .querySelector('[data-testid="partner-streak-card"]')
              ?.getAttribute('data-state') ?? null,
          todayFlames: [
            ...document.querySelectorAll('[data-testid$="-streak-day"][data-today="true"]'),
          ].map((slot) => slot.getAttribute('data-state') ?? ''),
          weekRows: [
            ...document.querySelectorAll(
              '[data-testid="daily-streak-week"], [data-testid="partner-streak-week"]'
            ),
          ].map((row) =>
            [...row.querySelectorAll('[data-testid$="-streak-day"]')].map((slot) => {
              const state = slot.getAttribute('data-state') ?? '';
              return slot.hasAttribute('data-today') ? `${state}*` : state;
            })
          ),
        };
      };
      /**
       * A hidden 1px element nested `probeDepth` deep, for `sampleFrame` to
       * observe. The browser lets a frame's later rounds of `ResizeObserver`
       * callbacks reach only elements deeper than the shallowest one the round
       * before reported, so a shallow probe would let the page's own observers
       * hear in this frame what they otherwise hear in the next.
       */
      let probe: HTMLElement | null = null;
      const frameProbe = (): HTMLElement => {
        if (probe?.isConnected) return probe;
        const outer = document.createElement('div');
        outer.setAttribute('aria-hidden', 'true');
        outer.style.cssText =
          'position:fixed;top:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none';
        let inner = outer;
        for (let depth = 0; depth < probeDepth; depth++) {
          const child = document.createElement('div');
          child.style.cssText = 'width:1px;height:1px';
          inner.appendChild(child);
          inner = child;
        }
        (document.body ?? document.documentElement).appendChild(outer);
        probe = inner;
        return inner;
      };
      /**
       * Sample this frame as it is about to be painted. Called from
       * `requestAnimationFrame`, which runs before the frame's layout and
       * before the page's `ResizeObserver` callbacks: a sample taken there
       * holds what scripts changed since the last frame, not yet what those
       * callbacks do about it. react-virtuoso moves its scroll position in one
       * when a row has changed height (`skipAnimationFrameInResizeObserver`),
       * so a note whose row a question box had just pushed down was sampled
       * below the thread's view in a frame that was painted with it in place.
       * A `ResizeObserver` made now reports its target once, in this frame,
       * after every observer made before it: the sample is taken there. What
       * a later round of callbacks changes in the same frame is not seen.
       */
      const sampleFrame = () => {
        const observer = new ResizeObserver(() => {
          observer.disconnect();
          if (!recording) return;
          frames.push(sample());
          if (frames.length >= maxFrames) recording = false;
        });
        observer.observe(frameProbe());
      };
      const tick = () => {
        if (!recording) return;
        sampleFrame();
        requestAnimationFrame(tick);
      };
      const api: FirstFramesApi = {
        start: () => {
          frames = [];
          actionAt = null;
          if (recording) return;
          recording = true;
          requestAnimationFrame(tick);
        },
        stop: () => {
          recording = false;
          return { frames, actionAt };
        },
      };
      window.__firstFrames = api;
      if (sessionStorage.getItem(onLoadKey) === '1') {
        sessionStorage.removeItem(onLoadKey);
        api.start();
      }
    },
    {
      onLoadKey: ON_LOAD_KEY,
      maxFrames: MAX_FRAMES,
      probeDepth: PROBE_DEPTH,
      watch: options.watch ?? [],
    }
  );
}

/** Start recording every frame, before the action. */
export async function startFrames(page: Page): Promise<void> {
  await page.evaluate(() => window.__firstFrames?.start());
}

/** Record every frame of the next document from its start, for a reload. */
export async function startFramesOnNextLoad(page: Page): Promise<void> {
  await page.evaluate((key) => sessionStorage.setItem(key, '1'), ON_LOAD_KEY);
}

/** Stop recording and return what was recorded since the start. */
export async function stopRecording(page: Page): Promise<Recording> {
  const recording = await page.evaluate(() => window.__firstFrames?.stop() ?? null);
  expect(recording, 'premise: the frame recorder is installed').not.toBeNull();
  return recording ?? { frames: [], actionAt: null };
}

/** Stop recording and return every frame since the start. */
export async function stopFrames(page: Page): Promise<Frame[]> {
  return (await stopRecording(page)).frames;
}

/**
 * The index of the first frame that counts: for a reload the first frame with
 * the dock (start-up before it is not under test), otherwise the first frame
 * after the action. Fails the test when the action or that frame is missing.
 */
export function firstCountedFrame(recording: Recording, reload: boolean): number {
  const { frames, actionAt } = recording;
  let first: number;
  if (reload) {
    first = frames.findIndex((frame) => frame.dock);
  } else {
    expect(actionAt, 'premise: the action was recorded').not.toBeNull();
    first = frames.findIndex((frame) => frame.t > actionAt!);
  }
  expect(first, 'a frame after the action is recorded').toBeGreaterThanOrEqual(0);
  return first;
}

/**
 * Every frame of `recording` from index `from` on that breaks `fault`'s rule, as
 * "frame N (ms): what". For a rule that starts at a frame the spec found itself;
 * {@link frameFaults} starts at the first counted frame.
 */
export function frameFaultsFrom(
  recording: Recording,
  from: number,
  fault: (frame: Frame) => string | null
): string[] {
  const faults: string[] = [];
  recording.frames.forEach((frame, index) => {
    if (index < from) return;
    const found = fault(frame);
    if (found) {
      faults.push(`frame ${index} (${Math.round(frame.t - recording.frames[0].t)} ms): ${found}`);
    }
  });
  return faults;
}

/** Every counted frame of `recording` that breaks `fault`'s rule, as "frame N (ms): what". */
export function frameFaults(
  recording: Recording,
  reload: boolean,
  fault: (frame: Frame) => string | null
): string[] {
  return frameFaultsFrom(recording, firstCountedFrame(recording, reload), fault);
}

/** Let `count` animation frames pass, so anything late lands in the recording. */
export async function letFramesPass(page: Page, count: number): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((done) => {
        let left = n;
        const next = () => (--left <= 0 ? done() : requestAnimationFrame(next));
        requestAnimationFrame(next);
      }),
    count
  );
}

/** A note fully visible and in place: opacity 1 and no translate. */
export function settled(note: FrameNote): boolean {
  return (
    note.opacity === 1 &&
    (note.transform === 'none' || note.transform === 'matrix(1, 0, 0, 1, 0, 0)')
  );
}

/** How far a note may sit from where it was in the frame before (sub-pixel rounding). */
const STILL = 1;

/** The names Love Notes shows before it knows the real ones. */
const PLACEHOLDER_SENDERS = ['You', 'Partner'];

/** What is wrong with a frame that shows Love Notes, or null when nothing is. */
function loveNotesFault(frame: Frame, partnerName: string): string | null {
  if (frame.spinner) return 'a spinner is visible';
  if (frame.loadingScreen) return `the ${frame.loadingScreen} shows`;
  if (frame.partnerName !== partnerName) {
    return `the partner row reads "${frame.partnerName}", not "${partnerName}"`;
  }
  const drawn = frame.notes.filter((note) => note.drawn);
  if (drawn.length === 0) return 'no note is in view';
  const placeholder = drawn.find((note) =>
    PLACEHOLDER_SENDERS.some((name) => note.caption.startsWith(`${name} ·`))
  );
  if (placeholder) return `a note is captioned "${placeholder.caption}"`;
  const moving = frame.notes.filter((note) => !settled(note));
  if (moving.length > 0) {
    return `notes are fading or rising: ${moving
      .map((note) => `"${note.text}" opacity ${note.opacity} transform ${note.transform}`)
      .join('; ')}`;
  }
  return null;
}

/** The drawn notes that moved since the frame before, as a fault, or null. */
function movedFault(before: Frame, frame: Frame): string | null {
  if (before.partnerRowHeight !== frame.partnerRowHeight) {
    const height = `${before.partnerRowHeight} to ${frame.partnerRowHeight}`;
    return `the partner row changed height (${height})`;
  }
  const was = new Map(before.notes.filter((n) => n.drawn).map((n) => [n.text, n.top]));
  const moved = frame.notes.filter(
    (note) => note.drawn && was.has(note.text) && Math.abs(was.get(note.text)! - note.top) > STILL
  );
  if (moved.length === 0) return null;
  return `notes moved: ${moved
    .map((note) => `"${note.text}" ${was.get(note.text)} to ${note.top}`)
    .join('; ')}`;
}

/**
 * Love Notes, from the first frame after the action until the recording
 * stopped, shows its notes in view, fully visible and in place, under the
 * partner's name: no empty thread, no spinner, no loading screen, no fade or
 * rise, no "Partner" or "You", and nothing moving from one frame to the next
 * (the stand-in giving way to Virtuoso's list included, and the feed line
 * appearing). Every frame before the action is the previous screen.
 *
 * `reload`: the first frame after the app's start-up (a blank document, the
 * auth check and the data loading screen, none of them with the dock), which
 * is not under test, is the first frame that counts.
 *
 * `shows`: a note whose text carries it is in view in that first frame.
 * `partnerName`: the partner's name, the same in every frame.
 */
export function expectNotesShownAtOnce(
  recording: Recording,
  options: { reload?: boolean; shows: string; partnerName: string }
): void {
  const { frames } = recording;
  expect(options.partnerName, 'premise: the partner has a name').not.toBe('Partner');
  const first = firstCountedFrame(recording, options.reload ?? false);
  const faults: string[] = [];
  const at = (index: number) => `frame ${index} (${Math.round(frames[index].t - frames[0].t)} ms)`;
  frames.forEach((frame, index) => {
    if (index < first) {
      if (!options.reload && (frame.spinner || frame.loadingScreen)) {
        faults.push(`${at(index)}: a spinner or loading screen replaces the previous screen`);
      }
      return;
    }
    if (!frame.view) {
      faults.push(`${at(index)}: Love Notes is not shown`);
      return;
    }
    const fault = loveNotesFault(frame, options.partnerName);
    if (fault) faults.push(`${at(index)}: ${fault}`);
    const moved = index > first ? movedFault(frames[index - 1], frame) : null;
    if (moved) faults.push(`${at(index)}: ${moved}`);
  });
  expect(faults, 'every frame after the action is Love Notes with its notes settled').toEqual([]);
  expect(
    frames[first].notes.some((note) => note.drawn && note.text.includes(options.shows)),
    `the first frame after the action shows "${options.shows}"`
  ).toBe(true);
}

/** Whether the note whose text carries `text` was ever in view mid-entrance, drawn or not. */
export function playedEntrance(frames: Frame[], text: string): boolean {
  return frames.some((frame) =>
    frame.notes.some((note) => note.text.includes(text) && !settled(note))
  );
}

/**
 * The texts of the notes other than those carrying `except` that were ever in
 * view mid-entrance, drawn or not.
 */
export function otherNotesMoving(frames: Frame[], except: string[] = []): string[] {
  const moving = new Set<string>();
  for (const frame of frames) {
    for (const note of frame.notes) {
      if (except.some((text) => note.text.includes(text))) continue;
      if (!settled(note)) moving.add(note.text);
    }
  }
  return [...moving];
}

/**
 * Picture notes come into view with their picture loaded and never change
 * height. From the first counted frame (the first frame after the action; the
 * first frame with the dock for `reload`; frame 0 for a recording with no
 * action, a scroll), every drawn note whose text carries one of `pictures`
 * (the stand-in's rows included) is `shown`: no loading or error box, no
 * `<img>` still loading, none missing. Its row keeps the height of the first
 * frame it was drawn in (+-1 px), the stand-in giving way to Virtuoso's list
 * included. Each named picture is drawn in at least one counted frame.
 */
export function expectPicturesShownAtOnce(
  recording: Recording,
  options: { pictures: string[]; reload?: boolean }
): void {
  const { frames, actionAt } = recording;
  expect(options.pictures.length, 'premise: pictures are named').toBeGreaterThan(0);
  let first: number;
  if (options.reload) {
    first = frames.findIndex((frame) => frame.dock);
  } else if (actionAt !== null) {
    first = frames.findIndex((frame) => frame.t > actionAt);
  } else {
    first = 0;
  }
  expect(first, 'a frame after the action is recorded').toBeGreaterThanOrEqual(0);
  const faults: string[] = [];
  const seen = new Set<string>();
  const heights = new Map<string, number>();
  const at = (index: number) => `frame ${index} (${Math.round(frames[index].t - frames[0].t)} ms)`;
  frames.forEach((frame, index) => {
    if (index < first) return;
    for (const note of frame.notes) {
      if (!note.drawn) continue;
      const named = options.pictures.find((picture) => note.text.includes(picture));
      if (!named) continue;
      seen.add(named);
      if (note.picture !== 'shown') {
        const shows = note.picture ?? 'no picture';
        faults.push(`${at(index)}: "${named}" shows ${shows}, not its picture`);
      }
      const was = heights.get(named);
      if (was === undefined) heights.set(named, note.height);
      else if (Math.abs(was - note.height) > STILL) {
        faults.push(`${at(index)}: "${named}" changed height (${was} to ${note.height})`);
      }
    }
  });
  expect(faults, 'every picture note in view shows its picture at its final height').toEqual([]);
  expect(
    options.pictures.filter((picture) => !seen.has(picture)),
    'every named picture was in view in a counted frame'
  ).toEqual([]);
}

/**
 * Photos opens with every saved photo showing (story 15.4). From the first
 * counted frame (the first frame after the action; the first frame with the dock
 * for `reload`; frame 0 for a recording with no action, a scroll), every frame
 * has the gallery's grid and no skeleton, no spinner and no loading screen, and
 * every tile in view is `shown` (a complete `<img>` with its natural size) at
 * opacity 1: no grey or pulsing box, no placeholder, no fade. Every frame before
 * the first counted one is the previous screen, with no spinner or loading
 * screen replacing it (except for `reload`, whose start-up is not under test).
 * Each caption in `captions` is in view in at least one counted frame.
 */
export function expectTilesShownAtOnce(
  recording: Recording,
  options: { captions: string[]; reload?: boolean }
): void {
  const { frames, actionAt } = recording;
  expect(options.captions.length, 'premise: captions are named').toBeGreaterThan(0);
  let first: number;
  if (options.reload) {
    first = frames.findIndex((frame) => frame.dock);
  } else if (actionAt !== null) {
    first = frames.findIndex((frame) => frame.t > actionAt);
  } else {
    first = 0;
  }
  expect(first, 'a frame after the action is recorded').toBeGreaterThanOrEqual(0);
  const faults: string[] = [];
  const seen = new Set<string>();
  const at = (index: number) => `frame ${index} (${Math.round(frames[index].t - frames[0].t)} ms)`;
  frames.forEach((frame, index) => {
    if (index < first) {
      if (!options.reload && (frame.spinner || frame.loadingScreen || frame.photoSkeleton)) {
        const cover = 'a spinner, skeleton or loading screen replaces the previous screen';
        faults.push(`${at(index)}: ${cover}`);
      }
      return;
    }
    if (frame.spinner) faults.push(`${at(index)}: a spinner is visible`);
    if (frame.loadingScreen) faults.push(`${at(index)}: the ${frame.loadingScreen} shows`);
    if (frame.photoSkeleton) faults.push(`${at(index)}: the skeleton grid shows`);
    if (!frame.photoGrid) faults.push(`${at(index)}: the Photos grid is not shown`);
    for (const tile of frame.tiles) {
      seen.add(tile.caption);
      if (tile.image !== 'shown') {
        const shows = tile.image ?? 'no image';
        faults.push(`${at(index)}: "${tile.caption}" shows ${shows}, not its photo`);
      } else if (tile.opacity !== 1) {
        faults.push(`${at(index)}: "${tile.caption}" is at opacity ${tile.opacity}`);
      }
    }
  });
  expect(faults, 'every tile in view shows its photo at opacity 1 in every frame').toEqual([]);
  expect(
    options.captions.filter((caption) => !seen.has(caption)),
    'every named photo was in view in a counted frame'
  ).toEqual([]);
}

/**
 * Photos opens with the saved names on it (story 15.5). From the first counted
 * frame (the first frame after the action; the first frame with the dock for
 * `reload`; frame 0 for a recording with no action), every frame shows
 * `subtitle` as the gallery's subtitle, and every named tile in view carries its
 * own initial on the owner badge (`initials`, keyed by the tile's caption): the
 * fallbacks "Y" and "P" and a subtitle without "shared with" never show. Every
 * caption in `initials` is in view in at least one counted frame.
 */
export function expectPhotoNamesAtOnce(
  recording: Recording,
  options: { subtitle: string; initials: Record<string, string>; reload?: boolean }
): void {
  const { frames, actionAt } = recording;
  const captions = Object.keys(options.initials);
  expect(captions.length, 'premise: captions are named').toBeGreaterThan(0);
  let first: number;
  if (options.reload) {
    first = frames.findIndex((frame) => frame.dock);
  } else if (actionAt !== null) {
    first = frames.findIndex((frame) => frame.t > actionAt);
  } else {
    first = 0;
  }
  expect(first, 'a frame after the action is recorded').toBeGreaterThanOrEqual(0);
  const faults: string[] = [];
  const seen = new Set<string>();
  const at = (index: number) => `frame ${index} (${Math.round(frames[index].t - frames[0].t)} ms)`;
  frames.forEach((frame, index) => {
    if (index < first) return;
    if (frame.photoSubtitle !== options.subtitle) {
      faults.push(
        `${at(index)}: the subtitle reads "${frame.photoSubtitle}", not "${options.subtitle}"`
      );
    }
    for (const tile of frame.tiles) {
      const want = options.initials[tile.caption];
      if (want === undefined) continue;
      seen.add(tile.caption);
      if (tile.initial !== want) {
        faults.push(`${at(index)}: "${tile.caption}" badge reads "${tile.initial}", not "${want}"`);
      }
    }
  });
  expect(faults, 'every frame shows the saved names on the subtitle and the badges').toEqual([]);
  expect(
    captions.filter((caption) => !seen.has(caption)),
    'every named photo was in view in a counted frame'
  ).toEqual([]);
}
