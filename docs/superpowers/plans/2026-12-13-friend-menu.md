# Friend right-click menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A flat Lumen friend menu: quick-action bar on top, rows with glyph and hint below, Block in red last.

**Architecture:** `js/friend-menu.js` (IIFE, `window.__lumenFriendMenu` guard, rAF-throttled MutationObserver like the other scripts) runs in Steam's "Menu" popup windows. It recognises a friend menu by Steam's React row keys, never by labels, and reorganises Steam's own row elements (clicks stay Steam's). A one-time wrap of the menu component's render turns the Trading and Manage submenus into flat rows. If the wrap fails, the submenus stay as Steam draws them.

**Tech Stack:** plain browser JS + CSS, `node:test` + jsdom, live checks over CDP (`tools/cdp.js`, `dev/cdpid.js`).

**Spec:** `docs/superpowers/specs/2026-12-13-friend-menu-design.md`

## Global Constraints

- No build step; no copied code from other themes (Steam-Enhanced was only read for structure).
- Rows are told apart by React key (`chat`, `voicechat`, `viewprofile`, `findgamestoplay`, `launchgame`, `joingame`, `watchgame`, `viewgameinfo`, `viewstorepage`, `viewcommunityhub`, `setnickname`, `quickaccess`, `managecategories`, `notifications`, `removefriend`, `block`, `trading`), never by label.
- Labels the script adds: English plus German, language from the `LANGUAGE` URL parameter.
- CSS: tokens only (`--lumen-fs-*`, 4px grid, `--lumen-dur-fast`, `--lumen-focus-ring`); accent only on Launch; hover changes color only; `node tools/check.js` must pass (option/base collisions, scales).
- `skin.json` change needs a Steam restart to load. One PR for this change, area label `client`; `main` is protected, merge only after the user says so.
- The working tree has unrelated uncommitted changes: branch from `main` as `feat/friend-menu`, commit only this plan's paths by path.

## Review Focus

- Friend not playing / offline: no game rows, bar still shows Message, Voice, Profile; no empty divider.
- Menus that are not friend menus (game menu, jump list, own-profile menu, group chat menu) stay untouched.
- A row Steam adds later (unknown key) stays visible, clickable, in the list before Block.
- Menu re-renders (hover, submenu open) must not duplicate the bar or hints.
- Keyboard: Tab/arrow focus order follows the visual order; focus ring visible.
- Language other than English/German falls back to English labels.

---

### Task 1: Classify and rebuild the menu (top-level rows)

**Files:**
- Create: `js/friend-menu.js`, `test/friend-menu.test.js`, `test/fixtures/friend-menu.html`
- Test fixture: capture the real menu markup once from the live "Menu" window (right-click a friend; `node dev/cdpid.js <menu page id> eval "document.body.innerHTML"`), trimmed; React keys can't survive in HTML, so the fixture marks each row with `data-key` and the script reads the key through `keyOf(el)`.

**Interfaces:**
- Produces: `window.__lumenFriendMenu = { keyOf(el): string|null, kindOf(key): string|null, build(menu: Element): void }`; rows get `data-lumen-kind="<kind>"`; the bar is `.lumen-fm-bar` with `button.lumen-fm-btn[data-lumen-kind]`; hints are `span.lumen-fm-hint`.
- `keyOf` reads the nearest React fiber `key` (up to 6 levels), falling back to `data-key` (used by tests).

- [ ] **Step 1: Write failing tests** in `test/friend-menu.test.js`: (a) a friend-in-game fixture yields `.lumen-fm-bar` with exactly Message, Voice, Profile buttons in that order; (b) `launchgame` row has `data-lumen-kind="launch"`; (c) an unknown-key row stays in the menu, unchanged, before the `block` row; (d) a non-friend menu (only `gamesections`-less jump list rows, no `chat`/`viewprofile`) gets no bar; (e) calling `build` twice leaves one bar; (f) with `LANGUAGE=german` the Message button reads "Nachricht", with `LANGUAGE=french` it reads "Message"; (g) offline-friend fixture (no game rows) has no `.lumen-fm-divider` directly before another divider or at the end.
- [ ] **Step 2: Run** `node --test test/friend-menu.test.js` — Expected: FAIL (script missing).
- [ ] **Step 3: Implement** `js/friend-menu.js`: detection (`chat` and `viewprofile` keys present), bar, `data-lumen-kind`, hint spans from a `HINTS` table keyed by kind (nickname "A name only you see" / "Ein Name nur für dich", categorize, notifications, inventory, tradeoffer, block), order via CSS `order` plus dividers inserted as theme nodes, MutationObserver mount guard. Spec lists the kinds and the red ones (`removefriend`, `block`).
- [ ] **Step 4: Run** the test file — Expected: all PASS; then `npm run lint`.
- [ ] **Step 5: Commit** `git add js/friend-menu.js test/friend-menu.test.js test/fixtures/friend-menu.html && git commit -m "feat: friend menu script with bar, kinds and hints"`.

### Task 2: Menu look (CSS)

**Files:**
- Modify: `client.css` (new `/* ---- Friend menu ---- */` section after the Menus section)

**Interfaces:**
- Consumes: Task 1's `.lumen-fm-bar`, `.lumen-fm-btn`, `.lumen-fm-hint`, `.lumen-fm-divider`, `[data-lumen-kind]`.

- [ ] **Step 1: Add the section** as in the reference screenshot: bar of equal blocks (icon over label, 8px gap, hover `--lumen-card-hover`), rows with a 16px glyph column and hint line in `--lumen-text-2` at `--lumen-fs-small`, `launch` row accent, `removefriend` and `block` in a red mixed from `--lumen-text` and a red already in tokens (or `#e5484d` only if tokens have none: check `tokens.css` first), 4px grid, `--lumen-dur-fast` color transitions, `:focus-visible` uses `--lumen-focus-ring`. Glyphs as inline SVG via CSS `mask` on `::before`, one per kind.
- [ ] **Step 2: Run** `npm run check && npm run lint` — Expected: PASS (no scale or collision errors).
- [ ] **Step 3: Commit** `git add client.css && git commit -m "style: friend menu bar, rows and hints"`. (Stage only the hunk for this section: `git add -p client.css`, since the file has unrelated edits.)

### Task 3: Flatten Trading and Manage

**Files:**
- Modify: `js/friend-menu.js`, `test/friend-menu.test.js`

**Interfaces:**
- Produces: `flatten(): boolean` — finds Steam's friend-menu component by shape (class whose render builds rows with keys `chat` and `trading`; found via the webpack `require` from `window.opener.webpackChunksteamui`, not by minified name), wraps its `render` once so the Manage submenu element becomes its rows (keys `setnickname`, `quickaccess`, `managecategories`, `notifications`, `removefriend`, `block`) in a fragment and Trading becomes two rows (kinds `inventory`, `tradeoffer`; Steam builds them inside its Trading component, so they get these keys from the wrap); returns `false` and changes nothing if any lookup fails. Undone on `pagehide`.
- Bar gains Favorite (`quickaccess`) and Remove (`removefriend`) buttons when those rows exist.

- [ ] **Step 1: Discovery in live Steam** (no code): with a friend menu open, find the component in the opener's webpack modules and note how Manage's and Trading's elements are built; write the shape rule into the script header comment.
- [ ] **Step 2: Write failing tests**: with a stubbed `window.opener` whose `flatten` lookup returns nothing, `build` still succeeds, Favorite/Remove buttons are absent, `Manage` and `Trading` rows stay; with a fixture that already contains the flat rows, the bar shows all five buttons in order Message, Voice, Profile, Favorite, Remove.
- [ ] **Step 3: Implement `flatten(): boolean`** and call it once before the first menu is built; guard with try/catch.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Live check**: right-click Aaron in the friends panel; expect the flat menu from the reference screenshot, every row works (Message opens a chat, Profile opens the profile), and Steam's popup window is not cropped by the taller content (if it is, measure the content and call Steam's resize for that popup, or add the same bottom room Steam gives its own menus). Take a screenshot to `dev/friend-menu.png`.
- [ ] **Step 6: Commit** `git add js/friend-menu.js test/friend-menu.test.js && git commit -m "feat: friend menu flattens Trading and Manage"`.

### Task 4: Wire up and ship

**Files:**
- Modify: `skin.json` (patch entry `{"MatchRegexString": "^(.* Menu|Menu)$", "TargetJs": "js/friend-menu.js"}` next to the existing `client.css` Menu patch)

- [ ] **Step 1: Add the patch entry** and run `npm run ci` — Expected: check, lint and test PASS (`check` verifies the new file exists).
- [ ] **Step 2: Commit** `git add skin.json && git commit -m "feat: load the friend menu script in Steam's menu windows"`.
- [ ] **Step 3: Restart Steam** (full exit; recreate `Steam/.cef-enable-remote-debugging` first), right-click friends in the friends list window; confirm the Review Focus cases by hand (offline friend, a game menu elsewhere unchanged).
- [ ] **Step 4: Open the PR** with `gh pr create` from `feat/friend-menu`, label `client`, screenshot `dev/friend-menu.png` described in the body; end the body with the Claude Code attribution line.
