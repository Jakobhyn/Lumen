# Kino und Still, Schritt 2: Bibliothek – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the library game page follow "Kino und Still":
- the game's colour and its blurred art carry the whole page;
- the play bar becomes a floating glass pill;
- the content below the art loses its boxes;
- the trailer gets a remembered pause button.

This plan also closes the P1 and P2 findings of the critique of 2026-12-05 (F1–F13, F19, F20).

**Architecture:**
- **New script `js/library-game.js`** runs in the main window for both "Library page" variants. It:
  - reads the hero art the page already shows;
  - sets the game colour through `window.LumenGameColor` and takes it back when you leave the game page;
  - puts one blurred copy of that art behind the page as a fixed backdrop.
- **CSS:**
  - The pill, the floating-control recipe and the box-free content are CSS.
  - Base styles go in `client.css`; the pill and the first screen go in `options/library-cinematic.css`; the window-button room goes in `options/bottom-floating.css`.
- **Scripts that change:**
  - `js/library-trailer.js` gains the pause toggle.
  - `js/library-more.js` moves More into the links row.
  - A new `js/control-names.js` names Steam's unnamed icon buttons and makes the floating window buttons keyboard-reachable.

**Tech Stack:**
- Plain CSS and browser JS (IIFE, no build).
- Tests: `node:test` + jsdom (`test/helpers.js`).
- Checks: ESLint/Stylelint and `tools/check.js`.
- Live checks: `node tools/cdp.js` against the running Steam client.

**Spec:** `docs/superpowers/specs/2026-12-05-kino-still-redesign-design.md` (§3, plus "Entscheidungen nach der Prüfung")

**Critique:** `.impeccable/critique/2026-12-05T23-04-08Z__options-library-cinematic-css.md` (git-ignored, local only; the findings this plan uses are quoted in the tasks).

## Global Constraints

- **Code style:** everything from Schritt 1 still applies:
  - no build step;
  - IIFEs guarded by `window.__lumen*`;
  - semantic Steam classes only, never hashed names;
  - option rules never share a selector with a base rule (`tools/check.js`).
- **Scales:**
  - font sizes `--lumen-fs-*`;
  - spacing 0/1/2/4/8/12/16/24/32 or ≥48px;
  - durations `--lumen-dur-fast|--lumen-dur|--lumen-dur-slow`;
  - no uppercase, no letter-spacing.
- **Motion:** hover changes colour only.
- **Glass (spec §1):**
  - `--lumen-float` (55 % layer), `blur(var(--lumen-float-blur))` (24px), edge `--lumen-float-edge` (9 % white);
  - shape `--lumen-radius-pill` (999px);
  - glass only where something floats over a picture.
- **Game colour in the library (spec decision):**
  - set on `:root` via `LumenGameColor.apply(color)`;
  - taken back with `apply(null)` when you leave a game page;
  - only active with the Game accent, which `apply` already checks.
- **Both variants (spec decision):**
  - "Library page: Classic" also gets the game colour and the blurred background, but not the pill.
  - "Bottom bar: Classic" must keep working with both library variants.
- **Performance (spec, PRODUCT.md "Light on the machine"):**
  - no `backdrop-filter` on the scroller or any large scrolling area;
  - the blurred background is one fixed element with a CSS `filter`, painted once.
- **Trailer (user's choice):**
  - it keeps looping;
  - a keyboard-reachable pause/play button is remembered across games and restarts in `localStorage` (`lumen.trailerPaused`).
- **Labels:**
  - Lumen's own labels follow `LANGUAGE`, English and German at least;
  - icon-only controls get an accessible name and a tooltip (`title`).
- **Live checks:**
  - new patches or conditions in `skin.json` need a full Steam restart (Steam → Exit);
  - recreate `Steam/.cef-enable-remote-debugging` before each restart;
  - never `location.reload()` the `Steam` window.
- **Workflow:**
  - Branch `feat/kino-still-library`, cut from `feat/kino-still-foundation`, because Schritt 1 (PR #56) is not merged yet.
  - Open the PR against `main` once #56 is merged; until then base it on `feat/kino-still-foundation`.
  - Commit `PRODUCT.md` (untracked today) in this PR.
  - Never stage `.taste/`, `index.html` or `preview/`.
  - Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - The PR body ends with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
  - Merge only on the user's word.

## Review Focus

1. **A game without hero art** (non-Steam shortcut, art not downloaded yet):
   - the accent stays light and no backdrop is drawn;
   - never an empty `url()` or a stale backdrop from the game before.
   - Pinned by a test in Task 1.
2. **Switching games quickly:** a colour that arrives late from the game before must not win over the current game's. Pinned by a test in Task 1.
3. **A fixed accent** (Violet, Custom …):
   - the page keeps that colour, because `apply` does nothing outside Game mode;
   - the blurred background still shows.
   - Pinned by Schritt 1's `apply` tests and the backdrop test in Task 1.
4. **Small window and long labels** (1366×768, German):
   - the pill and the links row wrap inside their room;
   - they never run under the floating window buttons, including while a download widens the downloads pill.
   - Checked live in Task 7, at 1366×768 with a running download.
5. **Paused trailer and focus:**
   - a remembered pause survives game switches and the page coming back into view;
   - the toggle and the window buttons show the focus ring when reached by Tab.
   - Pinned by tests in Task 5 and Task 6, and checked by keyboard in Task 7.

---

### Task 1: Game colour and blurred backdrop (`js/library-game.js`)

Closes F19 and the colour part of spec §3. Also takes the deferred `fromImage` timeout from Schritt 1.

**Files:**
- Create: `js/library-game.js`
- Create: `test/library-game.test.js`
- Modify: `shared/game-color.js` (`fromImage` timeout)
- Modify: `test/game-color.test.js`
- Modify: `skin.json` (new patch `^(Steam|Steam Games List)$` → `js/library-game.js`, placed right after the `shared/game-color.js` patch)
- Modify: `client.css` (backdrop rules; library grounds transparent)
- Modify: `options/library-cinematic.css:6` (scroller ground transparent)

**Interfaces:**
- **Consumes:** `window.LumenGameColor.fromImage(url, appId) → Promise<{accent, ink} | null>` and `.apply(color | null)` from Schritt 1.
- **Produces:**
  - `fromImage(url, appId, { timeout = 4000 } = {})`: it resolves `null` when the picture neither loads nor fails within `timeout` ms.
  - The element `div.lumen-backdrop[aria-hidden="true"]`, first child of `.AppDetailsMain`, with inline custom property `--lumen-backdrop: url("<hero url>")`.
  - The class `has-backdrop` on `.AppDetailsMain` while the backdrop has art.

**Fixture:** like `test/library-trailer.test.js`:
- a `.AppDetailsMain > .TopCapsule > .HeaderBackgroundImage > .ImgContainer > img.ImgSrc[src="/assets/<id>/abc/library_hero.jpg?c=1"]`;
- url `https://steamloopback.host/index.html`;
- `w.LumenGameColor` stubbed: `fromImage` records its arguments and returns a promise you control, and `apply` pushes into `applied`.

- [ ] **Step 1: Write the failing tests** in `test/library-game.test.js`:
  - `asks for the hero art's colour and applies it`:
    - `fromImage` is called with `("https://steamloopback.host/assets/620/abc/library_hero.jpg?c=1", "620")`;
    - after it resolves `{ accent: "#54bcd4", ink: "#111111" }`, `applied.at(-1)` deep-equals that colour.
  - `a late colour from the game before is ignored`:
    - start on 620 and keep its promise pending;
    - replace `.AppDetailsMain` with app 1030300 and resolve 1030300's colour;
    - then resolve 620's colour;
    - `applied.at(-1)` is 1030300's colour.
  - `leaving the game page takes the colour back`: remove `.AppDetailsMain`, tick, and `applied.at(-1) === null`.
  - `draws one blurred backdrop of the hero art`:
    - exactly one `.lumen-backdrop`, first child of `.AppDetailsMain`, with `aria-hidden="true"`;
    - its `style.getPropertyValue("--lumen-backdrop")` contains `/assets/620/abc/library_hero.jpg`;
    - `.AppDetailsMain` has `has-backdrop`;
    - after a further mutation and tick, there is still exactly one.
  - `a game without hero art gets no backdrop and the light accent`:
    - fixture without `img`;
    - no `.lumen-backdrop[style*="url"]`, no `has-backdrop`, `fromImage` not called, `applied.at(-1) === null`.
  - `works without LumenGameColor`: delete `w.LumenGameColor` before load; the backdrop is still drawn and nothing throws. (A fixed accent itself is covered by Schritt 1's `apply` tests: `apply` does nothing outside Game mode.)

  Add one test in `test/game-color.test.js`:
  - `fromImage gives up after the timeout`: `await w.LumenGameColor.fromImage("https://never.test/x.jpg", "1", { timeout: 20 })` is `null` within 200 ms. jsdom never loads images, so neither `onload` nor `onerror` fires.

- [ ] **Step 2: Run them and see them fail**

  Run: `node --test test/library-game.test.js test/game-color.test.js`
  Expected: library-game tests fail (script missing); the timeout test times out or fails.

- [ ] **Step 3: Implement**
  - `shared/game-color.js`: `fromImage(url, appId, { timeout = 4000 } = {})`, which resolves `null` on a `setTimeout` and resolves once only.
  - `js/library-game.js`, guarded by `window.__lumenLibraryGame`, with a rAF-throttled MutationObserver on `body` (`childList`, `subtree`, `attributes`, `attributeFilter: ["src"]`), like `js/library-trailer.js`:
    - **Hero image:** `.AppDetailsMain .HeaderBackgroundImage .ImgContainer img:not(.ImgBlur)`.
    - **App id:** the trailer's regex `/\/(?:assets|apps)\/(\d+)\//` on `img.src`.
    - **URL:** `img.src` is already absolute in the client (`https://steamloopback.host/...`).
    - **Game changes:** remember the current app id, ask `fromImage`, and apply only if the id is still current when it resolves.
    - **No game page or no art:** `apply(null)` once per change and remove `has-backdrop`.
    - **Missing library:** do nothing with colour when `window.LumenGameColor` is missing.
  - `client.css`, new block `/* ---- Library: game backdrop ---- */` after the library section:
    - `.lumen-backdrop`:
      - `position: absolute; inset: -48px; z-index: 0; pointer-events: none`;
      - `background: var(--lumen-backdrop) center / cover no-repeat`;
      - `filter: blur(48px) saturate(1.2)`;
      - a dark scrim via `::after` (`background: color-mix(in srgb, var(--lumen-bg) 78%, transparent)`).
    - `.AppDetailsMain.has-backdrop`: `overflow: hidden`, with its content above the backdrop (`position: relative; z-index: 1` on the other children).
    - `.AppDetailsMain > .Container` (Classic) and `.AppDetailsTransitionGroup` only turn transparent `:has(.has-backdrop)`.
  - `options/library-cinematic.css:6`: the scroller's `background: var(--lumen-bg)` becomes `transparent`.
  - **Colour change between games (spec §2 "Übergang"):** Play and the progress bar already fade their background through `--lumen-button-transition`; no extra transition on `:root`. Ruling: the spec's `--lumen-dur` would conflict with "hover uses `--lumen-dur-fast`", so the existing fast fade stays.

- [ ] **Step 4: Run the tests and see them pass**

  Run: `npm test`
  Expected: all pass.

- [ ] **Step 5: Check and commit**

  Run: `npm run check && npm run lint`
  Expected: both clean.

  ```bash
  git add js/library-game.js test/library-game.test.js shared/game-color.js test/game-color.test.js skin.json client.css options/library-cinematic.css
  git commit -m "feat(library): the game's colour and blurred art behind its page"
  ```

### Task 2: The play bar as a glass pill, one floating recipe

Closes F3, F8, F11, F18 and the corner half of F2.

**Files:**
- Modify: `tokens.css` (hover token, float hover, cluster width)
- Modify: `options/library-cinematic.css:184-210` (pill; Top in the recipe)
- Modify: `options/bottom-floating.css:46-60` (window buttons in the recipe; cluster width; scroller inset replaces the `--lumen-below-art: 40px` / `.lumen-more` margin lines at the end)
- Modify: `client.css:597-606` (sticky play bar in the recipe)

**Interfaces:**
- **Produces:**
  - `--lumen-float-hover`: `color-mix(in srgb, var(--lumen-layer-2) 70%, transparent)`.
  - `--lumen-float-cluster`:
    - `0px` by default (tokens);
    - set by `bottom-floating.css` to the width of the floating window buttons plus their right margin;
    - Task 4 uses it for the links row, Task 5 for the trailer toggle.
  - `--lumen-accent-hover` becomes `color-mix(in srgb, var(--lumen-accent) 86%, var(--lumen-on-accent))`. Hover moves toward the ink: it darkens with dark ink and lightens with light ink, so it is visible on the light accent (F8).

**Recipe** (the same declarations, by selector list, for the play pill, the sticky bar, Top, the trailer toggle from Task 5 and the floating window buttons):
- `background: var(--lumen-float)`;
- `backdrop-filter: blur(var(--lumen-float-blur)) saturate(1.4)`;
- `border: 1px solid var(--lumen-float-edge)`;
- `border-radius: var(--lumen-radius-pill)`;
- `box-shadow: var(--lumen-shadow-pop)`;
- hover `background: var(--lumen-float-hover)`.

There are no CSS mixins, so each file lists its own selectors. One comment in `tokens.css` next to the float tokens names the recipe.

- [ ] **Step 1: Capture the current state live** (there is no jsdom test for computed CSS)

  Run: `node tools/cdp.js eval "^Steam$" -e "(() => { const b = document.querySelector('.AppDetailsMain .InPage .PlayBar.Glassy'); const r = b.getBoundingClientRect(); const s = getComputedStyle(b); return [Math.round(r.width), s.borderRadius, s.backgroundColor].join(' | ') })()"`
  Expected: a width close to the window width, `8px`, an opaque `rgb(...)`. Write the line down in the ledger as the "before".

- [ ] **Step 2: Implement**
  - **Pill:**
    - `.AppDetailsMain .InPage .PlayBar.Glassy` follows the recipe;
    - `width: fit-content; max-width: calc(100% - 2 * var(--lumen-gutter) - var(--lumen-float-cluster))`;
    - `margin-left: var(--lumen-gutter)`;
    - Steam's inner `.Row` wraps (`flex-wrap: wrap`).
  - **Play:** `.PlayButton.PlayButton` gets `border-radius: var(--lumen-radius-pill)`, also in the joined StreamingSelector case in `client.css:496-509`, where the outer corners become pill-shaped.
  - **Values:** the stats (`.GameStat`, `.StatusAndStats`) have no background or border. The achievement bar (`.DetailsProgressContainer`) is a thin line: `height: 4px; border-radius: var(--lumen-radius-pill)`.
  - **Focus on Play (F18):** `outline: 2px solid var(--lumen-text); outline-offset: var(--lumen-focus-offset)` on `:focus-visible`.
  - **Recipe users:**
    - the sticky bar (`client.css:597-606`), which keeps its own size and becomes a pill;
    - `.lumen-top` (`options/library-cinematic.css:159-178`), whose `--lumen-bg` ground goes;
    - the bottom-bar buttons (`options/bottom-floating.css:46-60`).
  - **Window-button room (`bottom-floating.css`):**
    - `.AppDetailsMain { --lumen-float-cluster: calc(3 * 42px + 2 * 12px + 32px); }`;
    - while downloading, `:root:has(.BottomBar .DownloadStatus > div:not(:has(.Queue))) .AppDetailsMain { --lumen-float-cluster: calc(2 * 42px + min(360px, 40vw) + 2 * 12px + 32px); }`;
    - `.AppDetailsMain .Body.ScrollContainer { padding-bottom: 72px; }` (14 + 42 + 16), replacing `--lumen-below-art: 40px` and `.lumen-more { margin-bottom: 56px }`, which Task 4 no longer needs.
  - **Top:** `.lumen-top-dock` aligns right (`justify-content: flex-end`). The button keeps `margin-right: calc(var(--lumen-float-cluster) + 12px)`, so it sits left of the window buttons instead of over the content in the middle.

- [ ] **Step 3: Push live and measure**

  Run:
  ```bash
  cat options/header-compact.css options/library-cinematic.css options/bottom-floating.css client.css > dev/.combo.css
  sh tools/push.sh "^Steam$" dev/.combo.css
  ```
  Then repeat Step 1's eval.

  Expected:
  - the width is the content width (well under the window width);
  - the radius is `999px`;
  - the background is `rgba(...)` with alpha ≈ 0.55.

  Then screenshot: `node tools/cdp.js shot "^Steam$" dev/pill.png` (window visible).

- [ ] **Step 4: Check and commit**

  Run: `npm run ci`
  Expected: check, lint and test all pass.

  ```bash
  git add tokens.css options/library-cinematic.css options/bottom-floating.css client.css
  git commit -m "feat(library): play bar as a floating glass pill; one floating recipe"
  ```

### Task 3: Content without boxes

Closes F4, F5, F12 (style), F13, F20 and the deferred link minors from Schritt 1.

**Files:**
- Modify: `client.css`:
  - 460–466 (`.hltb-info`)
  - 493 (shared-library link)
  - 550–562 (links)
  - 567–574 (section cards)
  - 630–668 (activity cards)
  - 699 and 743–761 (inner panels)
  - 765–771 (Featured)
  - 777–800 (review prompt)
  - 805–809 (Highlight)

- [ ] **Step 1: Probe the selectors the critique could not name**

  Run: `node tools/cdp.js eval "^Steam$" -e "[...document.querySelectorAll('.AppDetailsMain *')].filter(e => getComputedStyle(e).textTransform === 'uppercase' && e.textContent.trim()).map(e => e.className + ' :: ' + e.textContent.trim().slice(0, 30)).slice(0, 20)"`
  Expected: the uppercase survivors (Featured, event type, HLTB labels) with their class lists.

  Also run the same eval for friend-name links in the activity feed. Filter by `color === 'rgb(26, 159, 255)'` or similar Steam blue.

  Write each semantic class you will target into the ledger. Skip hashed names; where only a hashed name exists, target by structure under a semantic parent.

- [ ] **Step 2: Implement**
  - **Sections:**
    - `.AppDetailsSection:not(.LinksSection)` drops background, border and radius;
    - sections get `padding: 24px 0 0`, `margin-bottom: 32px` and `border-top: 1px solid var(--lumen-stroke)`;
    - the first section after the links has no top line.
  - **Activity:**
    - the title, post box and each `[data-lumen-date]` entry drop their surfaces;
    - entries are separated by `border-top: 1px solid var(--lumen-stroke)` and `padding: 24px 0`;
    - the date `::after` stays;
    - headline and footer strips keep their hairlines and lose their own side padding to `0`.
  - **Inner panels:** `.BoxCarousel`, `.PartnerEvent`, `.PartnerEventMediumImage_Container`, `.EventBody`, `.ReviewContainer`, `.RatingContainer`, `.Highlight`, `.HiddenLabel` and `.AdditionalItem` become transparent with no border.
    - Media inside them (images, carousels) keeps `--lumen-radius`.
    - The review thumbs become pills in the recipe of secondary buttons: `--lumen-card-hover` ground, no border, `--lumen-radius-pill`.
  - **Featured (F5):** plain text in `--lumen-text-2`, `600 var(--lumen-fs-small)`, no band, `text-transform: none; letter-spacing: 0`. Likewise for every uppercase survivor from Step 1.
  - **HLTB (F12):**
    - no box; text at `--lumen-fs-small` at least, never 10px; no uppercase;
    - the details button colour is `var(--lumen-link)`.
  - **Links (deferred minor):** the shared-library link uses `var(--lumen-link)`.
  - **Store Page (F20):** `.AppDetailsMain .LinkInner span.Text { color: inherit !important; }`.
  - **Friend names (F13):** `--lumen-text`, weight 600, on the selectors from Step 1.

- [ ] **Step 3: Push live and look**

  Run: push as in Task 2 Step 3, scroll to the activity (`node tools/cdp.js eval "^Steam$" -e "document.querySelector('.AppDetailsMain .Body.ScrollContainer').scrollTop = 900"`), and take `node tools/cdp.js shot "^Steam$" dev/content.png`.

  Expected:
  - no visible box edges;
  - sections separated by space and single hairlines over the blurred art;
  - no uppercase text.

  Re-run Step 1's uppercase eval. Expected: `[]` (except text Steam renders in a game's own art).

- [ ] **Step 4: Check and commit**

  Run: `npm run ci`
  Expected: pass.

  ```bash
  git add client.css
  git commit -m "feat(library): content below the art without boxes, hairlines and space"
  ```

### Task 4: More in the links row; the first screen shows the way down

Closes F1 and F6.

**Files:**
- Modify: `js/library-more.js:51-57`
- Modify: `test/library-more.test.js`
- Modify: `options/library-cinematic.css`:
  - 13–19: `--lumen-below-art`
  - 119–142: links row and More

**Interfaces:**
- **Consumes:** `--lumen-float-cluster` (Task 2).
- **Produces:** `.lumen-more`, now the last child of `.LinksSectionBody` (or of `.LinksSection` when the body is missing).

- [ ] **Step 1: Change the tests first**
  - `adds one More button right after the links` becomes `adds one More button at the end of the links row`:
    - fixture `.LinksSection > .LinksSectionBody > .LinkInner`;
    - exactly one `.lumen-more`;
    - its `parentElement` has class `LinksSectionBody`;
    - it is the last element child.
  - Add `More stays at the end when Steam adds a link later`: append a `.LinkInner` to the body, tick, and assert `.lumen-more` is the last child and still the only one.

- [ ] **Step 2: Run and see them fail**

  Run: `node --test test/library-more.test.js`
  Expected: the two tests fail (More is a sibling of `.LinksSection`).

- [ ] **Step 3: Implement**
  - `mount()` places More at the end of `links.querySelector(".LinksSectionBody") ?? links`, and moves it back to the end when it is not the last child.
  - **CSS:**
    - the links row is a wrapping flex row;
    - `max-width: calc(100% - var(--lumen-float-cluster))`;
    - More is a link-sized pill: `--lumen-text-2`, `--lumen-radius-pill`, chevron after the label, same height as the links.
  - **First screen:**
    - `--lumen-below-art` becomes the links row's height (`56px`, the `.Link` height of 12 + 20 + 12 plus 12 gap), so the links and More end at the bottom of the first screen;
    - `.lumen-more.is-away` keeps `opacity: 0`, but with no margin there is no dead band.

- [ ] **Step 4: Run the tests and see them pass**

  Run: `npm test`
  Expected: all pass.

- [ ] **Step 5: Verify live**

  Push the CSS as in Task 2 Step 3. Inject the script per CLAUDE.md "Live JS": remove the old `.lumen-more`, reset `window.__lumenMore`, then evaluate `js/library-more.js` in the `Steam` window.
  Check with `node tools/cdp.js eval "^Steam$" -e "(() => { const m = document.querySelector('.lumen-more').getBoundingClientRect(); return [Math.round(m.bottom), innerHeight] })()"`.
  Expected: More's bottom ≤ the window's inner height.

- [ ] **Step 6: Commit**

  Run: `npm run ci`
  Expected: pass.

  ```bash
  git add js/library-more.js test/library-more.test.js options/library-cinematic.css
  git commit -m "feat(library): More sits in the links row on the first screen"
  ```

### Task 5: Pause button for the trailer

Closes F7.

**Files:**
- Modify: `js/library-trailer.js`
- Modify: `test/library-trailer.test.js`
- Modify: `options/library-cinematic.css` (toggle placement; joins the recipe list from Task 2)

**Interfaces:**
- **Consumes:** the float recipe and `--lumen-float-cluster` (Task 2).
- **Produces:**
  - `button.lumen-trailer-toggle` inside `.HeaderBackgroundImage`, with `aria-pressed` ("true" while paused), `aria-label` and the same `title`;
  - `localStorage["lumen.trailerPaused"] === "1"` while paused, removed when playing.

**Labels:**

| Language | Pause | Play |
|---|---|---|
| English | `Pause trailer` | `Play trailer` |
| German | `Trailer anhalten` | `Trailer abspielen` |

- [ ] **Step 1: Write the failing tests** (in the existing file and fixtures):
  - `a trailer comes with a pause button`: after the trailer starts, one `.lumen-trailer-toggle`, `aria-pressed="false"`, label `Pause trailer`.
  - `the button speaks German`: url with `?LANGUAGE=german`, label `Trailer anhalten`.
  - `pausing stops the trailer and is remembered`:
    - spy on `HTMLMediaElement.prototype.pause`, then click;
    - pause was called on the `.lumen-trailer`;
    - `localStorage["lumen.trailerPaused"] === "1"`;
    - `aria-pressed="true"`, label `Play trailer`.
  - `a remembered pause keeps the next game still`:
    - set the key before `load`;
    - `played` is `[]`, there is no `.lumen-trailer`, and the toggle shows `Play trailer`;
    - click it: `played` holds the game's manifest and the key is gone.
  - `coming back into view does not restart a paused trailer`:
    - stub `w.IntersectionObserver` before `load` to capture its callback;
    - pause;
    - call the callback with `[{ isIntersecting: true, target: video }]`;
    - the play spy was not called after the pause.
  - `no trailer, no button`: app 999 has no `.lumen-trailer-toggle`.

- [ ] **Step 2: Run and see them fail**

  Run: `node --test test/library-trailer.test.js`
  Expected: the six new tests fail; the old ones pass.

- [ ] **Step 3: Implement** in `js/library-trailer.js`:
  - `paused()` reads the key in a `try` block.
  - `show()` adds the toggle when a manifest exists, and creates and plays the video only when not paused.
  - The toggle's click flips the key, then either pauses the current video or creates and plays it.
  - The visibility and IntersectionObserver paths call `play()` only when `!paused()`.
  - The toggle is removed with the video in `drop()`.
  - With `prefers-reduced-motion` there is no trailer and no toggle (unchanged early return).
  - **CSS:**
    - the toggle follows the recipe, 42×42, round;
    - `position: absolute; right: calc(var(--lumen-gutter) + var(--lumen-float-cluster)); bottom: 24px; z-index: 4`;
    - pause and play icons as inline SVG in `currentColor`;
    - `:focus-visible` uses `--lumen-focus-ring`.

- [ ] **Step 4: Run the tests and see them pass**

  Run: `npm test`
  Expected: all pass.

- [ ] **Step 5: Commit**

  Run: `npm run ci`
  Expected: pass.

  ```bash
  git add js/library-trailer.js test/library-trailer.test.js options/library-cinematic.css
  git commit -m "feat(library): a remembered pause button for the trailer"
  ```

### Task 6: Names and keyboard for icon controls (`js/control-names.js`)

Closes F9 and F10.

**Files:**
- Create: `js/control-names.js`
- Create: `test/control-names.test.js`
- Modify: `skin.json` (patch `^(Steam|Steam Games List)$` → `js/control-names.js`)
- Modify: `options/bottom-floating.css` (`:focus-visible` ring on the window buttons)

**Interfaces:**
- **Produces:**
  - Each `.BottomBar .AddGameButton`, `.BottomBar .FriendsButton` and `.BottomBar .DownloadStatus > div` gets `tabindex="0"`, `role="button"` when it is not a `<button>`, and `aria-label` and `title` from its own `.Text` / `.Queue` text.
  - Enter and Space on it call `.click()`.
  - The play bar's unnamed `.RightControls .MenuButton`s get `aria-label` and `title`.

**Labels for the play bar buttons:**

| Button | English | German |
|---|---|---|
| Heart (`.FavoriteButton`) | `Favorite` | `Favorit` |
| Info | `Game info` | `Spielinfo` |
| Gear | `Manage` | `Verwalten` |

Only label buttons that have no name yet.

- [ ] **Step 1: Probe the markup**

  Run: `node tools/cdp.js eval "^Steam$" -e "[...document.querySelectorAll('.AppDetailsMain .RightControls .MenuButton, .BottomBar .AddGameButton, .BottomBar .FriendsButton, .BottomBar .DownloadStatus > div')].map(e => [e.tagName, e.className, e.tabIndex, e.getAttribute('aria-label'), e.textContent.trim().slice(0, 20)].join(' | '))"`
  Expected: the tag, classes, tabIndex (−1 for the window buttons) and current names.

  Ledger the semantic class or structural position that tells info from gear. Build the test fixture as a trimmed copy of this markup.

- [ ] **Step 2: Write the failing tests:**
  - `window buttons are reachable by Tab`: each of the three has `tabIndex === 0`.
  - `Enter and Space press a window button`: dispatch `keydown` with `key: "Enter"` and then `key: " "`; the click spy counts 2.
  - `window buttons are named by their own text`: `aria-label` and `title` equal the `.Text` content (e.g. `Add a Game`).
  - `play bar icons get a name in Steam's language`: with `LANGUAGE=german`, the heart's `aria-label` is `Favorit` and its `title` is the same.
  - `a name Steam already gives is kept`: a button with `aria-label="X"` keeps `X`.
  - `re-rendered buttons are named again`: replace the bar's HTML, tick, and the new buttons have `tabIndex` 0 and names.

- [ ] **Step 3: Run and see them fail**

  Run: `node --test test/control-names.test.js`
  Expected: fail (script missing).

- [ ] **Step 4: Implement**
  - The IIFE is guarded by `window.__lumenControlNames`, with a rAF-throttled MutationObserver.
  - A `WeakSet` stops key listeners from being added twice.
  - **CSS:** `.BottomBar :is(.AddGameButton, .FriendsButton, .DownloadStatus > div):focus-visible { outline: var(--lumen-focus-ring); outline-offset: var(--lumen-focus-offset); }`.

- [ ] **Step 5: Run the tests and see them pass**

  Run: `npm test`
  Expected: all pass.

- [ ] **Step 6: Commit**

  Run: `npm run ci`
  Expected: pass.

  ```bash
  git add js/control-names.js test/control-names.test.js skin.json options/bottom-floating.css
  git commit -m "feat(a11y): names and keyboard for Steam's icon-only controls"
  ```

### Task 7: Check in the real client, then open the PR

**Files:**
- Add: `PRODUCT.md`

- [ ] **Step 1: Restart Steam with the new patches**
  - Recreate `C:/Program Files (x86)/Steam/.cef-enable-remote-debugging`.
  - Ask the user for a full restart (Steam → Exit, then start).
  - Then run `node tools/cdp.js list`.
  - Expected: a `Steam` window is listed.

- [ ] **Step 2: Walk the combinations and screenshot each into `dev/`.** The window must be visible: check `document.visibilityState === "visible"` first.
  1. Cinematic + floating bar, a colourful game (Portal 2): Play in the game colour, blurred art below, pill clear of the window buttons.
  2. Same, scrolled to activity: no boxes, hairlines only.
  3. Switch to a second game and back, then to the library home: on the home page, `getComputedStyle(document.documentElement).getPropertyValue('--lumen-accent').trim()` is `#ececec`.
  4. A non-Steam shortcut or a game without hero art: light accent, no backdrop.
  5. Resize the window to 1366×768 with `LANGUAGE=german` and a download running: the pill and links wrap; nothing runs under the window buttons (Review Focus 4).
  6. Keyboard: Tab reaches the trailer toggle and the three window buttons with a visible ring; Space pauses the trailer; switch games and the trailer stays paused.
  7. "Library page: Classic" and "Bottom bar: Classic", each switched via Lumen's settings page: colour and backdrop present, no pill, nothing broken. Switch both back.

  Expected: each point holds. Ledger any miss as a finding and fix it with a failing test first, where it can be tested.

- [ ] **Step 3: Design pass.** Look at the screenshots through `frontend-design` and `design-taste-frontend` (spec "Werkzeuge"): does anything read as templated or generated? Ledger what you change.

- [ ] **Step 4: Commit PRODUCT.md and open the PR**

  ```bash
  git add PRODUCT.md
  git commit -m "docs: PRODUCT.md, Lumen's product context"
  git push -u origin feat/kino-still-library
  ```

  Open the PR with `gh pr create`:
  - base `main` if #56 is merged, else `feat/kino-still-foundation`;
  - title "Kino und Still 2: library game page";
  - the body lists the closed findings and links the spec.
