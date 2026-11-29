---
name: My Love — Live update prompt
status: final
updated: 2026-11-29
sources:
  - ../../backlog/story-native-shell-live-update-prompt.md
---

# My Love — Live update prompt: Experience Spine

> Paired with `DESIGN.md`. Composition reference: [key screens](mockups/key-live-update.html). **This spine wins on any conflict with a mock.** This spine changes two things in the ticket. The notifications **page** becomes a **drop-down list** under the header's bell: it is not a view, has no URL and adds no history entry (owner, 2026-11-04). The toasts move from the top centre, where `b9063841` put them, to the bottom: above the dock, or above the composer on Love Notes. Epic 12 (notification bell, owner 2026-11-29) then changed the list from an update-only list into a notification history, and put the bell on the website: the sections below say so. The mocks still show the earlier update-only list.

## Foundation

The live-update pieces (the toasts, the confirm dialog and the "Update now" entry) are the native iOS shell's only (Capacitor, `Capacitor.isNativePlatform()`), on every iPhone it runs on and in every iPhone Duo pose; the website and the Home Screen web app get none of them (ticket R10). The header bell and its drop-down list are on every surface, the website included (epic 12 R1). The UI system is My Love's kit (`src/index.css`, `kitClasses.ts`), and this spine adds only the behaviour of four pieces: the update toast, the confirm dialog, the header bell, and the bell's drop-down list. The update flow reads the existing `nativeUpdates` status (`idle`, `downloading` with a percent, `ready`).

## Information Architecture

| Surface | Reached from | Purpose |
|---|---|---|
| Update toast | Shown by the update check, on any view, Settings included | Says an update is downloading, then that it is ready |
| Notifications drop-down | The bell at the header's top-left, on every surface | A history with New and Old tabs: New holds the pinned Daily line while today's question is unanswered, "Update now" (native shell only) and the unread lines, Old the read ones. A line is a partner's love note or one of the other kinds below |
| Update confirm dialog | A tap on the ready toast or on the "Update now" entry | Asks before restarting |

The drop-down is a general notifications list: the live update is an entry only the native shell has, and a partner's love note is the first line of the history (epic 12, story 12.1). It is an overlay over the current view, not a view. Nothing is registered in `ViewType`, `pathMap`, the `App.tsx` URL ternaries, the render chain or `DESTINATIONS`. Settings has no app header, so the bell isn't shown there, while the toast still is (native shell).

The bell and its list are named "Notifications", as Settings → Notifications (push preferences) is, with the same bell icon. The owner accepts the shared name because the two are reached from different places: the header and Settings.

## Voice and Tone

| String | Where |
|---|---|
| `Downloading update…` | Download toast |
| `Update ready — tap to restart` | Ready toast |
| `Notifications` | Bell's name; the drop-down's accessible name |
| `New` / `Old` | The drop-down's two tabs |
| `{partner} sent you a love note` | A love-note line with one note |
| `{partner} sent you {n} love notes` | The same line counting {n} unread (or, in Old, read together) notes |
| `Update now` | Entry title (native shell) |
| `A new version of My Love is ready.` | Entry line |
| `You haven't answered today's question` | The pinned Daily line (story 12.3) |
| `No new notifications` | New with nothing waiting |
| `No earlier notifications` | Old with nothing read |
| `Update now?` | Dialog title |
| `You may lose what you're doing.` | Dialog body |
| `No` / `Yes` | Dialog buttons |

A line names the partner, as the rest of the app does ("Waiting on {partner}"); a partner with no name reads "Your partner". No string carries an exclamation mark. The ticket's one-line dialog string ("Update now? You may lose what you're doing") is split into a title and a body. No string names a build id, a version number or "bundle".

## Component Patterns

| Component | Behavioural rules |
|---|---|
| Update toast, downloading | Shows when the check starts a download (`downloading`), and only then: a build an earlier launch already downloaded skips it. The percent updates as the plugin reports it, and the bar slides until the first report arrives. It can't be closed or tapped. It leaves when the download ends, whether it worked or failed. On Love Notes it sits above the composer, not over it (see Responsive & Platform). |
| Update toast, ready | Shows when the status becomes `ready`, on this launch or on a later launch that finds the build already downloaded. It replaces the download toast in place. It stays until the person acts on it (owner, 2026-11-06: one that hid after 6 seconds was easily missed): a tap on its line hides it and opens the confirm dialog, and its × (a 44px target) hides it. It shows again on each launch while the update is still ready. |
| Bell button | On every surface, at the header's top-left in every pose. A tap opens the drop-down, and a tap while it is open closes it. It sits wherever the header is, so it isn't on Settings. |
| Bell dot | Shows while the pinned Daily line shows, an update is ready (native shell) or any line is unread. Opening the drop-down, switching tabs and closing it clear nothing. The update's part goes only when the update is applied (Yes, or the background swap), and after No it stays; a line's part goes when that line is read, and the pinned line's part goes when the question is answered. |
| Notifications drop-down | Opens under the bell, on New every time. Two tabs, New and Old, sit close together and centred at the top, each at least 44px tall. A tap anywhere outside it closes it, and that tap does nothing else: it doesn't press the control underneath. Changing view, or the app going to the background, also closes it. Opening it, switching tabs and closing it read nothing. Lines come newest first (Old by when each was read). |
| Width | The list is as wide as its longest line, at least the smaller of 320px and the room, at most the room (the screen minus both dock sides and two gutters). A line shows whole on one line, and wraps only when it is wider than the room. |
| Notification line | A partner's love note: a heart on the tint tile, then "{partner} sent you a love note" (or "… {n} love notes"), at least 44px tall. Unread, it carries a red dot at its right and its text is semibold; read, it has none. Unread love notes from the partner join one line that counts them; each read batch stays its own line in Old, which keeps the newest 50. A tap closes the drop-down, reads the love-note lines (they move to Old) and opens Love Notes. Opening Love Notes by any other route (the dock, a push) reads them too. A read made offline counts at the moment it happened. |
| Notification entry ("Update now") | New only, after the pinned Daily line, native shell only, for as long as the dot shows. A tap closes the drop-down and opens the confirm dialog. It has no swipe and no dismiss: it leaves only when the update is applied, and it never moves to Old. |
| Update confirm dialog | Modal, like the app's other confirms. **Yes** is a solid red pill and **No** a neutral one (card2 with a line-strong outline), so the two never read alike (owner, 2026-11-06). **No**, or a tap on the scrim, closes it: the app stays on its build and its screen, and the entry and dot stay. **Yes** disables both buttons and restarts on the new build (`applyUpdate`). If the restart fails, the dialog closes and the update stays waiting, with the entry and dot, for the background swap. |

## State Patterns

The Drop-down column below shows New with no unread line; an unread line adds its dot to the bell and its line to New in every row.

| State | Toast | Bell dot | Drop-down |
|---|---|---|---|
| No update (published build is the running one) | None | None | `No new notifications` |
| Downloading | Download toast with progress | None | `No new notifications` |
| Download fails, or `latest.json` unreadable or incomplete | Download toast leaves (if it showed); no ready toast | None | `No new notifications`. The next check (a return to the front, the 10-minute check or the next launch) tries again |
| Ready, this launch | Ready toast until tapped or closed | Shown | `Update now` entry |
| Ready, downloaded on an earlier launch | Ready toast until tapped or closed (no download toast) | Shown | `Update now` entry |
| Ready, after No | None until the next launch | Shown | `Update now` entry |
| Applied (Yes, or background and reopen) | None | None | `No new notifications` |
| Offline at launch | The check fails quietly, as in the fail row | None | `No new notifications` |
| Website / Home Screen web app | None | Bell; its dot only for an unread line | Bell's drop-down, never "Update now" |

## Other kinds of entries

Story 12.2 adds every other notification the person can get, each worded after its push, arriving without a reload and shown whatever the person's push switches say (a line and a push are separate). Each has its own icon on the tint tile, is at least 44px tall and carries the same red dot while unread. Only the love note and the photo group; every other kind is one line per item, in New and in Old, and Old keeps the newest 50 lines counted that way.

| Kind | Line | A tap opens | Read by |
|---|---|---|---|
| Love note | `{partner} sent you a love note` / `… {n} love notes` | Love Notes | A visit to Love Notes, or a tap |
| Photo | `{partner} added a photo` / `{partner} added {n} photos` (unread photos join one line, as love notes do; a read batch is one Old line) | Photos | A visit to Photos, or a tap |
| Partner request | `{name} sent you a partner request` (`Someone` with no name) | Partner | A visit to Partner, or a tap |
| Request accepted | `{partner} accepted your partner request` | Partner | A visit to Partner, or a tap |
| Event added | `{partner} added an event: {title}` | Home | A tap on that line only |
| Anniversary added | `{partner} added an anniversary: {title}` | Home | A tap on that line only |
| Date reminder | The reminder's own text (`In a week: {name}`, `Tomorrow: {name}`, `Today: {name}`), from 9:00 on the person's clock | Home | A tap on that line only |
| Nudge | `{partner} nudged you` | Daily | A visit to Daily, or a tap |
| Both answered | `You both answered today's question` while the question's date is the person's current date, `You both answered {Weekday}'s question` once it is earlier; the line keeps the question's date and is worded when shown | Daily while it is today's question, Past questions at that day once it is an earlier day's | A visit to Daily, or a tap |
| Late answer (story 12.4) | `{partner} answered {Weekday}'s question`, only when the question's date was before the person's current date when the partner answered second (`{partner} answered an earlier question` if the date cannot be read) | Past questions, scrolled to that day | A visit to Past questions, or a tap |

- **A visit reads its kinds.** Opening Photos reads the photo line, Partner reads both partner kinds, Daily reads both daily kinds, by any route (the dock, a push, the bell); Past questions (Partner's history page) reads the late-answer kind as well as the two partner kinds, and Partner's top page reads only the partner kinds. It reads while the view is current and the page visible: on entering, on a return to visible, on coming back online, and when a new unread line of those kinds arrives. A read made offline counts at the moment it happened. Lines of other kinds stay unread.
- **Date lines are read by a tap only.** An event, an anniversary and a date reminder are never read by opening Home, since the app starts there. A tap reads that one line, closes the list and opens Home; offline, the line shows read at once and the read is sent later.
- **Only a partner request shows with no partner.** An account with no partner sees only partner-request lines, and a visit to Partner reads them. Every other kind shows only for the current partner.
- **The server writes date reminders.** A scheduled job writes each reminder's line at 9:00 in the person's time zone (the same text as the local notification), whether or not a device opens the app that day, and writes each one once per person and day. A reminder whose 9:00 came before its date was added or last changed gets no line, and an unlinked couple gets none.
- **A long line wraps.** A line wider than the room, such as an event with a long title, wraps onto a second line and shows whole; no line is cut short.
- **A late answer comes with the both-answered line.** The partner's second answer to an earlier day adds two lines, "You both answered {Weekday}'s question" (opens Past questions at that day) and "{partner} answered {Weekday}'s question" (opens Past questions at that day). It is a line only: Daily, the dock and the Past questions card get no dot for it. The answer to the question of the person's current date adds no late-answer line. Each earlier day has its own line, and a tap reads the whole kind, as a visit to Past questions does (that page shows every day).
- **No line for** a mood, a Poke, a Kiss or a Fart, or the 8 PM daily reminder.

## The pinned Daily line

Story 12.3 pins one more row at the top of New: "You haven't answered today's question". It is not a notification line: nothing stores it, the server holds no item for it and no push goes with it. The device derives it (`isTodayUnanswered`, `src/stores/dailyUnanswered.ts`) from the day it shows and the queued picks.

| Part | Rule |
|---|---|
| Row | The dock's Daily glyph (`Flame`) on the tint tile, then the sentence, semibold, with a 10px danger dot at its right, at least 44px tall. No time stamp, no chevron |
| Order in New | The pinned line first, then "Update now" (native shell only), then the unread lines. Never in Old, never counted as a line |
| Shows while | A partner is linked and either the shown day is the device's date and the person's own pick is missing (state `none` or `partner`) with no pending queued pick for it, or the device's date has moved past the shown day, so the line appears at the device's midnight with no reload, offline included |
| Hidden | With no day read, an `unlinked` answer, a known no-partner account, or a shown day ahead of the device's date |
| Bell dot | On while the line shows |
| A tap | Closes the list and opens Daily. It marks nothing: the line and both dots stay, through opening Daily and a reload, until the person answers |
| Goes | At once when the person answers online, or queues an answer offline (a refused queued pick brings it back); another device drops it after its page is reloaded. A missed day rolls over: the same one line stands for the new question, never a second |

The midnight and foreground re-reads of the day (`useDailyDayRereads`) are mounted in `App`, so they run on every view, not only on Daily.

## Interaction Primitives

- Tap only. No swipe on the toast, the entry or the drop-down, and no long-press.
- One overlay at a time. Opening the dialog first hides the toast or closes the drop-down, whichever opened it.
- The drop-down has no scrim. A touch outside it closes it. A tab is a tap; there is no swipe between them.
- Motion: the toast springs up from below (the shipped spring, mirrored for the bottom edge) and fades out. The drop-down fades in over 150 ms with a 4px drop from the bell. With Reduce Motion on, both only fade.

## Touch Floor

- Every target is at least 44pt: the bell, each tab, each entry and line, the ready toast (one 44px-high line), No and Yes (48px pills).
- The bell's dot sits inside the bell's 44px hit area, so a tap on the dot is a tap on the bell.
- Reduce Motion: the toast and the drop-down only fade (see Interaction Primitives).

## Key Flows

### Flow 1: The download shows, the ready update shows, and Yes applies it now (Casey, iPhone Duo folded, column dock, morning coffee)

1. Casey opens My Love. The deploy from last night is newer than the build Casey is running.
2. **The download shows:** "Downloading update…" rises above the home-indicator band, clear of the capsule. The bar fills and the percent counts up.
3. **The ready update shows:** the toast turns into "Update ready — tap to restart", and a dot appears on the bell at the header's top-left.
4. **Tapping asks first:** Casey taps the toast. It goes, and the dialog asks "Update now?", with "You may lose what you're doing." under it.
5. Casey isn't in the middle of anything and taps **Yes**.
6. **Climax — Yes applies it now:** the app restarts on the new build at once. Casey is back in the app with no toast and no dot, and the drop-down says "No new notifications".

Failure: the restart fails. The dialog closes, the dot and the entry stay, and the background swap applies the update later (Flow 2, step 7).

### Flow 2: No leaves it waiting, and the background swap still applies it (Jessie, regular iPhone, bottom dock, writing a love note)

1. Jessie opens the app halfway through a love note. The update downloaded on the previous launch, so no download toast shows.
2. **The ready update shows:** "Update ready — tap to restart" sits just above the typing box, clear of it, until Jessie taps it or its ×. Jessie closes it and keeps typing. The dot stays on the bell.
3. **The notifications drop-down:** later, Jessie taps the bell. The drop-down opens under it with one entry: "Update now", "A new version of My Love is ready."
4. **Tapping asks first:** Jessie taps the entry. The drop-down closes and the dialog opens.
5. **No leaves it waiting:** Jessie taps **No**. The dialog closes, the half-written note is still there, and the dot stays.
6. Jessie sends the note and switches to Messages.
7. **Climax — the background swap still applies it:** when Jessie comes back, the app is on the new build. No toast, no dot, and New is empty.

### Flow 3: A failed check is quiet, and with no update nothing shows (Casey, on the subway, no signal)

1. Casey opens the app with no connection. The update check fails.
2. **A failed check is quiet:** no toast stays and no dot appears, and the app runs the build it has. New says "No new notifications".
3. Casey opens the app again that evening on Wi-Fi. The check runs again, and the published build is the one Casey already runs.
4. **Climax — no update, nothing shows:** the header looks as it did, with a bell and no dot, and no toast appears.

## Responsive & Platform

| Surface / pose | Bell | Right slot | Toast |
|---|---|---|---|
| Shell, bottom dock (non-Duo iPhones, Duo inner portrait) | Top-left | Settings gear | `{spacing.toast-gap}` above the bottom dock |
| Shell, Duo column right (folded portrait, landscapes, right pane) | Top-left | Gear-sized spacer (story 2.8) | Just above the home-indicator band, clear of the right column |
| Shell, Duo column left (left pane) | Top-left, inside the 84pt left inset | Gear-sized spacer | Just above the home-indicator band, clear of the left column |
| Website and Home Screen web app | Top-left, as in the shell (epic 12 R1); the dock's form follows the same side-column rule | Gear | None (the toasts are the shell's) |

The drop-down follows the bell: its left edge sits at the header's left inset plus `--dock-left`.

**Love Notes, every pose.** The composer sits at the bottom of the view, right where the toast would go, so on Love Notes both toasts sit `{spacing.toast-gap}` above the composer's top edge. They move with it as it grows by a line of text or a picture preview, so they never cover the typing box. The offset follows the composer's live top edge, never a fixed number. On every other view they stay `{spacing.toast-gap}` above `--dock-top`.

## Out of scope and follow-ups

- **More lines.** A line carries no time stamp. The update's rule (the dot clears only when the update is applied) is specific to it.
- **Ticket edits.** R9 and R10 and the "registers as a new view" Note describe a page. They need rewording to the drop-down (`bmad-agent-po`).
- Safari and the Home Screen web app's own update are bug 2 (`bug-website-reloads-mid-use-on-update.md`).
