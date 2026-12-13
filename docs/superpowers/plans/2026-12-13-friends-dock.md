# Friends dock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Steam's friends list in a right-hand column of the main window, switchable in settings.

**Architecture:** `js/friends-dock.js` (IIFE, `window.__lumenFriendsDock`) finds Steam's mount function by shape, mounts the tree into `#lumen-friends-dock`, keeps the title "Steam", remembers open/closed in `localStorage`. `options/friends-dock.css` reserves the space. A new setting loads both.

**Tech Stack:** plain JS/CSS, node:test + jsdom, live checks over CDP.

**Spec:** `docs/superpowers/specs/2026-12-13-friends-dock-design.md`

## Global Constraints
- Failure is silent and safe: no dock, no change to the page.
- Tokens, 4px grid, doubled selectors in option CSS; `node tools/check.js` passes.
- English and German labels for anything the script writes (the toggle's `aria-label`).
- Own branch `feat/friends-dock`, own PR, area label `settings` and `client`; commit by path (the tree has unrelated edits).

## Review Focus
- The webpack lookup finds nothing (Steam changed): no element added, no error thrown, Friends button unchanged.
- The friends stores are not ready yet when the script runs: it waits, and gives up after a timeout.
- The window title is renamed by Steam after the mount: it is put back to "Steam" each time.
- Script runs twice (re-injection): one dock only.
- Open/closed survives a restart; default open.

---

### Task 1: Mount logic

**Files:**
- Create: `js/friends-dock.js`, `test/friends-dock.test.js`

**Interfaces:**
- Produces: `window.__lumenFriendsDock = { findMount(req): Function|null, start(): Promise<boolean>, toggle(): boolean (new open state), isOpen(): boolean }`. `findMount(req)` scans `req.m` for a module whose source contains `PopupFriendsListDimensions` and `elTarget`, requires it and returns the export that is a function with `length === 3`, no `prototype.render`, whose source contains `elTarget`.

- [ ] **Step 1: Write failing tests**: `findMount` picks the right export from a fake `req` and returns null for none; `start()` with no webpack chunk resolves `false` and adds no element; with fakes (opener with chunk, `g_FriendsUIApp` ready) it calls the mount function with `(friendStore, chatStore, #lumen-friends-dock)` and adds `html.lumen-dock-on`; the title is put back to "Steam" after the mount renames it; a second `start()` does not add a second dock; `toggle()` flips `isOpen()`, the class on `html` and the stored value; stores not ready within the timeout resolve `false`.
- [ ] **Step 2: Run** `node --test test/friends-dock.test.js` — Expected: FAIL (script missing).
- [ ] **Step 3: Implement** the script as specified; the poll for readiness uses rAF/timeouts of at most 10 seconds.
- [ ] **Step 4: Run** the file, then `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git add js/friends-dock.js test/friends-dock.test.js docs/superpowers/specs/2026-12-13-friends-dock-design.md docs/superpowers/plans/2026-12-13-friends-dock.md && git commit -m "feat: friends dock mounts Steam's friends tree"`.

### Task 2: Layout, setting and the rail button

**Files:**
- Create: `options/friends-dock.css`
- Modify: `skin.json` (condition "Friends panel": "Right side" default loads the CSS and the script for `^(Steam|Steam Games List)$`; "Window" is empty), `js/side-rail.js` (the Friends button toggles the dock when `window.__lumenFriendsDock` has started), `test/side-rail.test.js`, `client.css` (a "Friends dock" section for the mounted tree's surface and header, only what the live check shows is needed)

- [ ] **Step 1: Failing test** in `test/side-rail.test.js`: with `window.__lumenFriendsDock = { isOpen: () => true, toggle }` clicking the rail's Friends button calls `toggle` and not Steam's `.FriendsButton`; without the object it clicks `.FriendsButton` as before.
- [ ] **Step 2: Run** — Expected: FAIL; then implement the branch in `side-rail.js` and run — Expected: PASS.
- [ ] **Step 3: Write** `options/friends-dock.css`: `#lumen-friends-dock` fixed, `top: 48px` (the header height), right 0, bottom 0, width `--lumen-dock-w: 320px`, `html.lumen-dock-on` shrinks `.OuterFrame > .ContentFrame`, the bottom bar and `.lumen-start` by the dock width; closed = `display: none`.
- [ ] **Step 4: Add the condition** to `skin.json`; run `npm run ci` — Expected: PASS.
- [ ] **Step 5: Commit** the files by path.

### Task 3: Live check and PR

- [ ] **Step 1:** Inject script and CSS into the live main window (reset `window.__lumenFriendsDock` first); check: column shows, content shrinks, title stays "Steam", toggle works, right-click shows the flat menu, double click opens Steam's chat. Screenshot to `dev/friends-dock.png`.
- [ ] **Step 2:** Fix what the screenshot shows in `client.css`/`options/friends-dock.css`; re-run `npm run ci`.
- [ ] **Step 3:** Push `feat/friends-dock`, open the PR with `gh pr create --label settings --label client`, end the body with the Claude Code attribution line.
