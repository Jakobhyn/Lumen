# Library home, middle area ("Magazin") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the library home calmer: News as one large and two small cards, a new "Recently played" shelf of large covers, and Steam's "All games" grid smaller and quieter.

**Architecture:** News stay Steam's own cards, re-laid by CSS grid (`client.css`). The shelf is built in `js/library-home.js` from `collectionStore` and mounted into Steam's library home between What's New and My games, with or without the sidebar. The start page loses its recent row. "All games" stays Steam's, restyled by CSS.

**Tech Stack:** Plain CSS and browser JS (no build step); `node:test` + jsdom for tests; `tools/cdp.js` / `tools/push.sh` for live checks.

**Spec:** `docs/superpowers/specs/2026-12-18-library-middle-design.md`

## Global Constraints

- Tokens only: colors from `tokens.css`, type sizes `--lumen-fs-small|body|section|title|display`, spacing on the 4px grid (4, 8, 12, 16, 24, 32, 48), motion `--lumen-dur-fast` (hover/color) and `--lumen-dur`. Hover changes color only.
- Accent is reserved for Play and primary actions, selection and progress.
- Selectors: Steam's semantic classes (`.UpdatesContainer`, `.PartnerEventRowCapsule`, `.ShowcaseHeader`, …), never hashed names.
- Option files load before base CSS; all new CSS goes in `client.css` (no option file), so there are no collisions.
- Scripts stay IIFEs guarded by `window.__lumen*`, re-mounting through the rAF-throttled `MutationObserver`.
- Labels: English and German (`t.recent` = "Recently played" / "Zuletzt gespielt").
- Never call `location.reload()` on the `Steam` main window.
- Lumen's own code only; no code from other themes.
- `main` is protected: own branch, own PR, label `library`. Merging only after the user says so.

## Review Focus

- No games played yet: no shelf and no empty heading (not a broken box).
- Steam re-renders the library home and drops the shelf: it returns once, never twice.
- Fewer than 5 played games: the shelf shows what exists, columns do not stretch absurdly.
- Fewer than 3 news cards (or none): the layout degrades to what is there, no empty slots.
- German Steam: title is "Zuletzt gespielt", relative times in German.
- With the sidebar on (`lumen-rail-on`) the start page overlay has no recent row, but the library page still has the shelf.
- "Continue banner: Off" removes the script, so the shelf goes with it (accepted, mention in PR).

---

### Task 0: Branch and the pending work

**Files:** none

- [ ] **Step 1: Ask the user what to do with the uncommitted changes** on `feat/rail-add-game` (`client.css`, `js/library-home.js`, `store/hero.css`, `webkit.css`). They overlap the files this plan edits, so they must be committed on their branch (or stashed by the user) first. Do not stash or discard them on your own.
- [ ] **Step 2: Create the branch** from up-to-date `main`: `git switch -c feat/library-magazin main`. Expected: clean `git status` apart from untracked files.
- [ ] **Step 3: Commit the spec and this plan** by path: `git add -- docs/superpowers/specs/2026-12-18-library-middle-design.md docs/superpowers/plans/2026-12-18-library-middle.md && git commit -m "docs: library middle (Magazin) design and plan"`.

### Task 1: Spike on the live client, record the findings

**Files:**
- Modify: `docs/superpowers/specs/2026-12-18-library-middle-design.md` (append a "Findings" section)

**Interfaces:**
- Produces: the DOM facts Tasks 2 to 5 rely on: (a) parent element and class of the News block `.UpdatesContainer` and of the My games shelf (`.ShowcaseHeader`'s shelf), i.e. the exact mount point for the shelf; (b) whether `.EventRowCarousel .BoxCarouselContents` can be a CSS grid (it is a transform-scrolled row) without breaking the paging arrows; (c) how the games grid sizes covers (CSS variable, inline width, or absolute positions).

- [ ] **Step 1:** Open Steam's library home (`node tools/cdp.js eval "^Steam$" -e "SteamUIStore.Navigate('/library/home')"` through `window.opener` if needed; Steam may sit on another page first). With `node tools/cdp.js eval`, dump (a) and (c); with `sh tools/push.sh "^Steam$" dev/.combo.css` try `display: grid; grid-template-columns: 2fr 1fr; grid-template-rows: 1fr 1fr` on `.EventRowCarousel .BoxCarouselContents` with the first `.PartnerEventRowCapsule` spanning two rows.
- [ ] **Step 2:** Take `node tools/cdp.js shot "^Steam$" dev/spike.png` (use a timeout; it hangs while minimized) and judge: do the three cards show, do the arrows still page?
- [ ] **Step 3:** Append "Findings" to the spec: the mount point, the grid result, the cover-size mechanism, and the decision. **Decision rule:** if the grid works, Task 2 is CSS only. If not, Task 2 becomes a JS re-layout that moves Steam's three cards into a `.lumen-news` wrapper (move, don't clone, so Steam's click handlers stay).
- [ ] **Step 4: Commit** the spec change: `git commit -m "docs: library middle findings" -- docs/superpowers/specs/2026-12-18-library-middle-design.md`.

### Task 2: News as one large and two small cards

**Files:**
- Modify: `client.css` (block "Library home: What's New as cards", line ~1285)

**Interfaces:**
- Consumes: the Task 1 decision and selectors.
- Produces: nothing other tasks call.

- [ ] **Step 1:** Implement per the Task 1 decision. Target look: first card two thirds wide, full height, title at `--lumen-fs-section` over a bottom scrim on the picture; cards 2 and 3 stacked in the last third, title at `--lumen-fs-body`; gap 16px; cards 4 and onwards hidden (paging arrows hidden too if all shown cards fit). Reuse the existing card surface (`--lumen-card`, `--lumen-stroke`, `--lumen-radius`).
- [ ] **Step 2:** Push live (`cat options/header-compact.css options/library-cinematic.css options/bottom-floating.css client.css > dev/.combo.css`, then `sh tools/push.sh "^Steam$" dev/.combo.css`) and check by screenshot with 3 cards, then simulate 1 and 2 cards (hide siblings with a test style) and confirm no empty slots.
- [ ] **Step 3:** `npm run check && npm run lint`. Expected: pass (scales, no collisions).
- [ ] **Step 4: Commit:** `git commit -am "feat: library news as one large and two small cards"` (stage `client.css` only).

### Task 3: The "Recently played" shelf (JS, test first)

**Files:**
- Modify: `js/library-home.js`
- Test: `test/library-home.test.js`

**Interfaces:**
- Consumes: existing `recentGames()`, `coverUrls(app)`, `hover(target, lines)`, `gameLines(app)`, `ago(seconds)`, `go(path)`, `railOn()`, `el(tag, cls, text)` in the same file; the mount point from Task 1.
- Produces: `shelf(games: App[]): HTMLElement` (a `section.lumen-shelf` with `h3.lumen-shelf__title`, `ul.lumen-shelf__row`, one `li.lumen-shelf__item` per game holding `button.lumen-shelf__game` > `img.lumen-shelf__cover`, `span.lumen-shelf__name`, `span.lumen-shelf__when`, and a sibling `button.lumen-shelf__play`); `mountShelf(games: App[]): void`, called from `mount()` in both rail and non-rail mode. `coverRow` is replaced by `shelf` (it has no other caller).

- [ ] **Step 1: Write the failing tests** in `test/library-home.test.js` (the `home` fixture gets the Task 1 structure: News block, then a My games shelf node with a `.ShowcaseHeader`):
  - `shelf shows the five most recently played visible games, newest first, between What's New and My games`: with 7 played games, `.lumen-shelf__name` texts equal the 5 newest names; `.lumen-shelf` sits after `.UpdatesContainer` and before the My games shelf.
  - `shelf title and times follow the German language`: `LANGUAGE=german` gives "Zuletzt gespielt".
  - `shelf shows fewer than five games when fewer were played`: 2 played, 2 items.
  - `no shelf and no heading without played games`: no `.lumen-shelf` element.
  - `shelf comes back once after Steam re-renders`: remove it, `await tick(30)`, exactly one `.lumen-shelf`.
  - `a click on a shelf game opens its page; Play runs it`: calls contain `["nav", "/library/app/20"]` and, for Play, `["run", "20", "", -1, 100]` (same call as the Continue banner).
  - `shelf also mounts with the sidebar on`: with `lumen-rail-on` and no overlay, `.lumen-shelf` exists in the library page.
- [ ] **Step 2: Run** `node --test test/library-home.test.js`. Expected: the new tests FAIL (no `.lumen-shelf`).
- [ ] **Step 3: Implement** `shelf` (renamed from `coverRow`, fixed to 5 games, class names `lumen-shelf*`, plus the Play button using the Continue banner's `RunGame` call) and `mountShelf`, which finds the mount point, replaces the shelf only when the game list key (`appid` list) changed (same idea as `swap`), removes it when there are no games, and never adds a second one. Call it from `mount()` in both branches.
- [ ] **Step 4: Run** `node --test test/library-home.test.js`. Expected: the new tests PASS.
- [ ] **Step 5: Commit** `js/library-home.js` and the test file: `git commit -m "feat: recently played shelf on the library home"`.

### Task 4: Take the recent row off the start page

**Files:**
- Modify: `js/library-home.js` (`shell`, `fill`)
- Test: `test/library-home.test.js`

**Interfaces:**
- Consumes: Task 3 (the shelf owns "recently played").
- Produces: a start page (`.lumen-home`) with hero, head, stats, friends and downloads only.

- [ ] **Step 1: Update the tests.** Replace `recently played lists the games after the one being continued, newest first` with `the start page has no recent row; the library has the shelf instead` (`.lumen-home .lumen-recent`/`.lumen-shelf` absent, `.lumen-shelf` present outside `.lumen-home`). Move `hovering a recently played game shows when, how long and whether it is installed` to `.lumen-shelf__game`.
- [ ] **Step 2: Run** `node --test test/library-home.test.js`. Expected: FAIL (row still on the start page).
- [ ] **Step 3: Implement:** remove the `recent` slot from `shell()` and the `swap(wrap, "recent", …)` call from `fill()`; update the file header comment and the `shell()` comment.
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit:** `git commit -am "feat: the start page drops the recent row"` (the two files only).

### Task 5: Shelf styling and a quieter "All games"

**Files:**
- Modify: `client.css` (replace blocks `.lumen-recent*` at ~1675 with `.lumen-shelf*`; extend "Library home: shelf headers")

**Interfaces:**
- Consumes: shelf markup from Task 3; the cover-size mechanism from Task 1.

- [ ] **Step 1: Shelf CSS.** `.lumen-shelf__row`: 5 equal columns (`repeat(5, minmax(0, 1fr))`, fewer games leave the same column width, left aligned), gap 16px, covers `aspect-ratio: 2/3`, 6px radius, name `--lumen-fs-body` 600, when `--lumen-fs-small` in `--lumen-text-3`. Hover changes the cover border color only; `.lumen-shelf__play` (accent) is visible on hover and keyboard focus, positioned on the cover's bottom edge. Title uses the same style as the other shelf titles (`--lumen-fs-section`).
- [ ] **Step 2: "All games".** Per Task 1's mechanism, make the covers about 20% smaller with 16px gaps; tone the date badge on covers down to `--lumen-fs-small` on a softer scrim (decide on the live page; keep it readable).
- [ ] **Step 3: Check live** with the combo push and screenshots at 1440 and 1920 px wide windows: the page should read as steps in size (large news, large shelf, small archive).
- [ ] **Step 4:** `npm run ci`. Expected: check, lint and tests all pass.
- [ ] **Step 5: Commit:** `git commit -am "feat: shelf styling and a quieter All games grid"`.

### Task 6: Verify and open the PR

**Files:** none new

- [ ] **Step 1:** Restart Steam fully (Steam → Exit; recreate `Steam/.cef-enable-remote-debugging` first if you need CDP) and look at the real page in English and German, with the sidebar on and off, once with a hovered shelf game and once with Play.
- [ ] **Step 2:** `npm run ci` once more; fix anything red.
- [ ] **Step 3:** Push the branch and open the PR with label `library`, a short description of the three changes and the note that "Continue banner: Off" also removes the shelf. Then `get_status`/`bind_pr` per the harness rules. Do not merge until the user says so.

---

**Self-review notes:** every spec goal maps to a task (news → 2, shelf → 3 and 5, start page → 4, quieter grid → 5, spike/fallback → 1, branch/PR → 0 and 6). `shelf`, `mountShelf` and the `lumen-shelf*` class names are the same in Tasks 3 to 5. Hover-Play and "5 games" are the calls made in the spec.
