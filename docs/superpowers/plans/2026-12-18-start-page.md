# Start page: fewer blocks, more games: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The start page keeps its hero and "Recently played", drops the friends card and stats strip, adds a "Ready to play" cover row, and shows downloads only when there is something to show.

**Architecture:** All changes are in `js/library-home.js` (builders and the `shell`/`fill` slots), the "Library home" block of `client.css`, and `test/library-home.test.js`. The new row reuses `coverRow`; no new files, no new data sources.

**Tech Stack:** Plain browser JS and CSS (no build), `node:test` + jsdom, ESLint, Stylelint, `tools/check.js`.

**Spec:** `docs/superpowers/specs/2026-12-18-start-page-design.md`

## Global Constraints

- Plain CSS/JS, no build step; no code copied from other themes.
- CSS uses tokens from `tokens.css` only: type sizes `--lumen-fs-*`, spacing on the 4px grid (4, 8, 12, 16, 24, 32, 48), motion `--lumen-dur-fast|--lumen-dur`. `tools/check.js` fails on off-scale values.
- Labels exist in English and German ("Ready to play" / "Bereit zum Spielen").
- The hero's look is unchanged; the greeting stays on the hero.
- Own branch and PR from `main`; PR gets the label `library`. Do not touch the untracked `library-activity.css` / `library-stats.css`.

## Review Focus

- A library with no installed, unplayed or old games: "Ready to play" is absent, not an empty heading.
- The hero game and every game in "Recently played" never repeat in "Ready to play".
- Only one played game (no recent row): "Ready to play" still shows.
- Not-installed games, tools (`app_type !== 1`) and hidden games never appear in "Ready to play".
- Download finished while the page is open: the card appears and disappears without a reload (slot key changes).

---

### Task 1: Branch, remove friends card and stats strip

**Files:**
- Modify: `js/library-home.js`, `client.css`, `test/library-home.test.js`

**Interfaces:**
- Produces: `shell()` with slots `hero`, `head`, `recent`, `downloads` only (task 2 adds `ready`, task 3 reshapes `downloads`). `fill()` no longer calls `friendsCard`/`statsStrip`/`libraryStats`.

- [ ] **Step 1: Branch.** `git switch -c feat/start-page-focus main`. Check the untracked files stay untracked (`git status`).
- [ ] **Step 2: Update the tests first.** In `test/library-home.test.js` delete the tests "friends online…", "library numbers…" and "hovering a friend…". Add one test, "the start page has no friends card and no numbers strip", that loads the page with `extras()` and asserts `.lumen-card--friends`, `.lumen-stats` and `.lumen-friend` are all `null`. Update the file's top comment to drop "friends". Remove the `library` fixture only if no remaining test uses it (task 2 uses it).
- [ ] **Step 3: Run it to see it fail.** `node --test --test-name-pattern="no friends card" test/library-home.test.js` → FAIL (card still present).
- [ ] **Step 4: Remove the code.** In `js/library-home.js` delete `onlineFriends`, `friendsCard`, `friendLines`, `libraryStats`, `statsStrip`, `STAT_ICONS`, `icon`; the `friends` and `stats` slots in `shell()` and their `swap` calls in `fill()`; the `friends`, `nobody`, `inGame`, `owned`, `playing`, `yours`, `notOwned` label keys (both languages) and the now unused `hoursOf` only if nothing else uses it (`gameLines` does, keep). The `.lumen-home__duo` wrapper stays until task 3. Update the file's header comment: no "who is online".
- [ ] **Step 5: Remove the CSS** in `client.css`: `.lumen-friend*`, `.lumen-card--friends` rules, `.lumen-stats`/`.lumen-stat*` rules, `.lumen-home .lumen-stats`, `.lumen-home__duo .lumen-card__list:has(.lumen-friend)`, and set `.lumen-home__stage .lumen-continue__body { bottom: 72px }` back to the hero's normal value (delete that rule and its comment). First `grep -rn "lumen-friend\b\|lumen-friend__" js options` to confirm `friends-dock` does not use these class names; if it does, leave those rules.
- [ ] **Step 6: Verify.** `npm test` → all pass; `npm run lint` and `npm run check` → clean.
- [ ] **Step 7: Commit** (include the spec and plan): `git add docs/superpowers js/library-home.js client.css test/library-home.test.js && git commit -m "feat: start page drops the friends card and the numbers strip"` with the attribution line.

### Task 2: "Ready to play" row

**Files:**
- Modify: `js/library-home.js`, `client.css` (only if the row needs a rule), `test/library-home.test.js`

**Interfaces:**
- Consumes: `allGames()`, `isInstalled(app)`, `coverRow(title, games, line, mod)`, `ago(seconds)`, `swap(wrap, slot, key, make)`.
- Produces: `readyGames(shownIds: Set<number>): App[]` (installed games not in `shownIds`; never played first, then oldest `rt_last_time_played` first, ties by `display_name`; max 12) and `readyRow(games): HTMLElement` = `coverRow(t.ready, games, a => a.rt_last_time_played ? ago(a.rt_last_time_played) : t.unplayed, "ready")`. Labels `t.ready`: "Ready to play" / "Bereit zum Spielen". New slot `ready` after `recent` in `shell()`.

- [ ] **Step 1: Write failing tests** (use the `library` fixture in the file, extended as needed):
  - `ready to play lists installed games not shown above: never played first, then longest ago` → expects names in that order, title `Ready to play`, and lines "Not played yet" for never-played, relative time otherwise.
  - `ready to play never repeats the hero or the recent row` → the set of names in `.lumen-recent--ready` is disjoint from `.lumen-continue__name` and `.lumen-recent--played` names.
  - `ready to play skips games that are not installed, tools and hidden games`.
  - `ready to play is absent when nothing qualifies` → `.lumen-recent--ready` is `null` (no heading).
  - `ready to play speaks German` → title "Bereit zum Spielen", line "Noch nicht gespielt".
- [ ] **Step 2: Run them, expect FAIL.** `node --test --test-name-pattern="ready to play" test/library-home.test.js`
- [ ] **Step 3: Implement** `readyGames` and `readyRow`, the `t.ready` labels, the `ready` slot, and in `fill()`: `shown = new Set(games.slice(0, 13).map(a => a.appid))`, `swap(wrap, "ready", ready.map(a => a.appid).join(), () => ready.length ? readyRow(ready) : document.createDocumentFragment())`. Hover cards work through `coverRow` already.
- [ ] **Step 4: Run all tests** `npm test` → PASS; `npm run lint && npm run check` → clean.
- [ ] **Step 5: Commit** `feat: start page shows games that are ready to play`.

### Task 3: Downloads only when there is something to show

**Files:**
- Modify: `js/library-home.js`, `client.css`, `test/library-home.test.js`

**Interfaces:**
- Consumes: `downloadCard()`, `swap`, the existing download key in `fill()`.
- Produces: `downloadCard()` returns `null` when nothing is active, queued or recently updated; `fill()` swaps an empty fragment in that case. The `.lumen-home__duo` wrapper is removed: the `downloads` slot sits directly under `ready`. The `idle` label key and the "Nothing downloading" line are removed; "N in queue" stays for a queue without an active download.

- [ ] **Step 1: Rewrite the download tests.** `downloads: absent when idle and nothing was updated` (extras with `RecentlyCompleted: []` → no `.lumen-card--downloads`); `downloads: recently updated games show without an idle line` (card present, `.lumen-updated__name` = ["App 7"], no `.lumen-card__empty`); keep the active-download assertions unchanged; keep "a click on Downloads opens the downloads page" (it must use an extras with an active or updated download). Add `downloads appear and go away while the page is open` (mutate `downloadsStore`, wait for the 5 s refresh via calling `w.LumenStart`-free path: change the store and `await tick(...)`, or trigger a DOM mutation to run `mount`).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the conditional card and remove the `duo` wrapper from `shell()`; in CSS delete `.lumen-home__duo` rules; give `.lumen-card--downloads` no extra width rule (it fills the column).
- [ ] **Step 4: Verify.** `npm run ci` → everything green.
- [ ] **Step 5: Commit** `feat: start page shows downloads only while there is something to show`.

### Task 4: Check it in Steam and open the PR

**Files:** none (verification, PR)

- [ ] **Step 1: Live check.** Per CLAUDE.md: concatenate `options/header-compact.css options/library-cinematic.css options/bottom-floating.css client.css` into `dev/.combo.css`, reset `window.__lumenHome`, inject `js/library-home.js` with `node tools/cdp.js eval`, push the CSS with `sh tools/push.sh "^Steam$" dev/.combo.css`, open the start page (`window.LumenStart.open()`), take `node tools/cdp.js shot "^Steam$" dev/start.png` and look at it: hero unchanged, two cover rows on one edge, no friends card, no strip, no empty block at the bottom. Never reload the main window.
- [ ] **Step 2: Push and open the PR** with label `library`, a short German-free English description, the attribution line. Wait for the user's "Ja, mergen" before merging.

## Self-review notes

- Spec coverage: removal (task 1), hero bottom offset (task 1), ready row with order and labels (task 2), downloads only when active (task 3), tests and PR (tasks 1–4).
- Names consistent: `readyGames`, `readyRow`, slot `ready`, mod `ready`, `t.ready`.
