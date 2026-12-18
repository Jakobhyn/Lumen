# Startup screen "Constellation" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Lumen's plain startup screen with a calm star constellation that traces the Lumen mark, a time-of-day greeting and a games/friends line, with a setting to keep the old look or turn it off.

**Architecture:** Extend the existing `js/startup.js` overlay. The mode (`constellation` default, `quiet`) comes from the CSS variable `--lumen-startup`, set by option CSS like other JS options. The scene is an inline SVG built by the script and animated by CSS; the ready-check and timers stay untouched, the animation never delays Steam.

**Tech Stack:** Plain CSS, SVG, browser JS (no build step); `node:test` + jsdom; Stylelint/ESLint via `npm run ci`.

**Spec:** `docs/superpowers/specs/2026-12-18-startup-constellation-design.md`

## Global Constraints

- Plain CSS/SVG/JS, no canvas, no backend, no companion plugin, no new dependency.
- Own artwork and code only; nothing copied from another theme (CLAUDE.md).
- Tokens only: colors `--lumen-accent` etc., type `--lumen-fs-*` (12/14/18/32/44), weights 400/600, spacing on the 4px grid, motion `--lumen-dur-fast|--lumen-dur|--lumen-dur-slow`; `npm run check` enforces it.
- Option files load before base CSS: option rules that share a selector with base rules need a doubled class.
- Labels follow the `LANGUAGE` URL parameter: English plus German at least.
- `prefers-reduced-motion`: finished mark and text, no animation.
- The screen leaves as soon as Steam is ready; it never waits for the animation.
- `skin.json` changes apply after a full Steam restart.
- Own branch off `origin/main` and own PR with label `client`; do not carry the unrelated uncommitted changes of the current checkout.

## Review Focus

- No Steam data at start (`window.opener` missing, stores undefined, name empty): no error, greeting without name, no stats line.
- Name from the account contains markup (`<b>x</b>`): shown as plain text.
- Steam ready before the animation ends: scatter class set at once, overlay still removed after the fade.
- Language not English/German (e.g. `french`): English wording.
- Greeting hour boundaries 5, 12, 18, 22.
- Mode variable missing or unknown: constellation.
- Reduced motion: the CSS has a reduced-motion block for the new classes.

---

### Task 1: Branch and worktree

**Files:** none changed.

**Interfaces:**
- Produces: a worktree on branch `feat/startup-constellation` from `origin/main` with `node_modules` installed; spec and plan copied in and committed.

- [ ] **Step 1: Create the worktree** (use superpowers:using-git-worktrees): `git fetch origin`, branch `feat/startup-constellation` from `origin/main`.
- [ ] **Step 2: Install and baseline**: in the worktree run `npm ci` then `npm run ci`. Expected: all green.
- [ ] **Step 3: Bring the docs over**: copy `docs/superpowers/specs/2026-12-18-startup-constellation-design.md` and this plan from the original checkout into the worktree and commit them by path (`docs: startup constellation design and plan`).

---

### Task 2: Modes, greeting and stats line in `js/startup.js`

**Files:**
- Modify: `js/startup.js`
- Test: `test/startup.test.js`

**Interfaces:**
- Consumes: shared context `window.opener || window` with `friendStore.m_FriendsUIFriendStore.self.display_name`, `.online_friends` (array), `collectionStore.allAppsCollection.allApps` (fall back to `appStore.allApps`), games = `app_type === 1 && visible_in_game_list !== false` (same rules as `js/library-home.js`).
- Produces (DOM, used by Task 3 CSS): root `.lumen-startup` gets modifier `.lumen-startup--constellation` or `--quiet`. Constellation children: `svg.lumen-startup__sky[aria-hidden]`, `p.lumen-startup__greeting`, `p.lumen-startup__stats`. Quiet children: unchanged (`.lumen-startup__mark` + label). Finishing adds `.is-done` to the root as today.
- Produces (internal): `startupMode(): "constellation" | "quiet"` (reads `getComputedStyle(document.documentElement).getPropertyValue("--lumen-startup").trim()`, anything but `quiet` is constellation); `greeting(hour: number): string`; `statsLine(): string` (empty when nothing known).

- [ ] **Step 1: Write failing tests** in `test/startup.test.js` (helper `opener(extra)` builds the stub with `Object.defineProperty(w, "opener", { value })`; vars via `page(..., { vars: { "--lumen-startup": "quiet" } })`):
  - `quiet mode keeps the mark and the old line`: `.lumen-startup--quiet`, has `.lumen-startup__mark`, text `Steam is starting.`, no `.lumen-startup__sky`.
  - `no mode variable gives the constellation`: `.lumen-startup--constellation` with `.lumen-startup__sky`; unknown value `"fancy"` likewise.
  - `greeting follows the hour`: with fake timers or `Date` stub for hours 4→"Good night", 5→"Good morning", 11→"Good morning", 12→"Good afternoon", 17→"Good afternoon", 18→"Good evening", 21→"Good evening", 22→"Good night"; German `?LANGUAGE=german` hour 18 → "Guten Abend".
  - `greeting names the account, as text`: display_name `NVHT` → `Good evening, NVHT`; display_name `<b>x</b>` → `textContent` equals `Good evening, <b>x</b>` and `querySelector("b")` is null.
  - `stats line shows what is known`: 4409 games and 12 online friends → `4,409 games · 12 friends online`; German → `4.409 Spiele · 12 Freunde online`; only games → `4,409 games`; nothing → empty text.
  - `no Steam data does not throw`: no opener, stores undefined → greeting `Good evening` (no comma), stats empty, overlay exists.
  - `stats fill in when the stores load later`: stub empty at start, then set the stores, `await tick(700)` → stats line appears.
  - `french falls back to English`.
- [ ] **Step 2: Run** `node --test test/startup.test.js` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** in `js/startup.js`: keep ready-check, timers and `finish()` as they are. Add strings table (english, german), `greeting`, `statsLine` (numbers via `toLocaleString(locale)`, parts joined with ` · `, friends part only when > 0, games part only when > 0), name via `textContent`, `startupMode`. Constellation branch builds the greeting and stats paragraphs and (for now) an empty `svg.lumen-startup__sky`; stats are refreshed with `setInterval(…, 500)` that `finish()` clears. Quiet branch builds today's DOM. German detection stays as is (`LANGUAGE=german` or `lang="de"`).
- [ ] **Step 4: Run** `node --test test/startup.test.js` — Expected: all PASS (the four old tests still pass).
- [ ] **Step 5: Commit** `feat: startup screen modes, greeting and stats line`.

---

### Task 3: Constellation scene, CSS and preview page

**Files:**
- Modify: `js/startup.js` (scene), `client.css` (the `Startup loading screen` block at about line 2433)
- Create: `preview/startup.html`
- Test: `test/startup.test.js`

**Interfaces:**
- Consumes: Task 2 DOM.
- Produces: inside `.lumen-startup__sky` (viewBox `0 0 24 24` for the mark, sky wider: use a `0 0 160 100` viewBox with the mark scaled into the centre): `path.lumen-startup__line` per mark edge (pathLength 1, drawn by `stroke-dashoffset`), `circle.lumen-startup__star` for each mark vertex (mark points) plus 40 background stars from a fixed-seed generator so the sky is the same each start. Each star carries `style="--i: n; --dx: …; --dy: …"` (stagger index, scatter offset). `finish()` adds `.is-done` which scatters the stars (CSS) before the overlay fades.
- Mark geometry (Lumen mark, 24-grid): shape 1 vertices (5,4) (9,4) (9,15) (19,15) (16,20) (5,20); shape 2 vertices (12,4) (19,4) (15,11) (12,11).

- [ ] **Step 1: Write failing tests**:
  - `the sky traces the mark`: 10 mark stars (`.lumen-startup__star--mark`) and 10 lines in `.lumen-startup__sky`, at least 40 background stars; building it twice gives identical star positions.
  - `finishing scatters before the overlay is gone`: after the library appears, root has `.is-done` at once and still exists at `tick(100)`, removed after `tick(900)` (fade unchanged).
  - `reduced motion is handled in the CSS`: read `client.css`, assert it contains an `@media (prefers-reduced-motion: reduce)` block that mentions `.lumen-startup__star` and `.lumen-startup__line`.
- [ ] **Step 2: Run** `node --test test/startup.test.js` — Expected: new tests FAIL.
- [ ] **Step 3: Implement** the SVG builder in `js/startup.js` (`createElementNS`, deterministic generator, no `Math.random`) and the CSS in `client.css`: layout of sky above greeting above stats (sky sized with `--lumen-*` spacing, stats line `min-height` of one line so filling in does not shift anything); lines draw in with `stroke-dashoffset` over `--lumen-dur-slow`; stars fade in staggered by `--i` (multiples of a token, no raw `ms`); stars drift and fade on `.is-done` using `--dx/--dy`; accent only on the mark stars and lines, background stars in a mix of `--lumen-text`; reduced-motion block shows everything in its final state with no animation. Quiet mode keeps its current rules.
- [ ] **Step 4: Prototype page** `preview/startup.html`: links `../tokens.css` and `../client.css`, stubs `window.opener` with a name, 4,409 games and 12 friends, loads `../js/startup.js`, plus a button that adds the `.is-done` path (simulates Steam ready) and a `?mode=quiet` switch. Open it in the Browser pane and screenshot; check the look against the spec (calm, no glow or pulse).
- [ ] **Step 5: Run** `npm run ci` — Expected: green, including the scale checks of `tools/check.js`.
- [ ] **Step 6: Commit** `feat: startup constellation scene`.

---

### Task 4: Setting, docs, live check

**Files:**
- Create: `options/startup-constellation.css`, `options/startup-quiet.css`
- Modify: `skin.json`, `README.md`, `test/` if `check.test.js` pins the old values

**Interfaces:**
- Produces: setting "Startup screen" (tab "Window") with values `Constellation` (default), `Quiet`, `Off`. Constellation and Quiet both load `js/startup.js` for `^(Steam|Steam Games List)$`; their option CSS sets `:root { --lumen-startup: constellation }` / `quiet`.

- [ ] **Step 1: Write failing check**: run `npm run check` after changing the default in `skin.json` to `Constellation` before creating the files — Expected: FAIL (missing files / unknown default); this is the test for the manifest.
- [ ] **Step 2: Implement**: the two option files (one declaration each), the three values in `skin.json` (replace `On`; description: "Constellation greets you under the stars, Quiet shows a mark and one line, Off keeps Steam's own").
- [ ] **Step 3: Docs**: update the Startup row in the README settings table (`Constellation (default), Quiet, Off`) and the Sign-in/startup feature line; note in the PR text that a saved value `On` falls back to the default.
- [ ] **Step 4: Run** `npm run ci` — Expected: green.
- [ ] **Step 5: Live check** (after a full Steam restart with `Steam/.cef-enable-remote-debugging` recreated): the screen shows at start, mode variable is read correctly for each setting value (check Constellation and Quiet; watch that the option CSS is applied before the script reads it, otherwise read the mode again when the splash is built), scatter and fade when the library opens, no flicker. Never `location.reload()` the main window.
- [ ] **Step 6: Commit** `feat: Startup screen setting with Constellation, Quiet and Off`, push, open the PR with label `client`, and stop for the user's "Ja, mergen".
