# Robust against Steam updates: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Steam update no longer breaks Lumen silently, and fewer of its rules depend on names that a Steam build renames.

**Architecture:** A dev-tooling "doctor" drives the running client over CDP, records which theme selectors match per view, and reports what stopped matching since the saved baseline. `tools/check.js` rejects new generated class names. Web pages move to stable hooks.

**Tech Stack:** Node (no new dependencies), `node:test` + jsdom, CDP over `127.0.0.1:8080`, plain CSS and browser JS.

**Spec:** `docs/superpowers/specs/2026-12-18-robust-selectors-design.md`

## Global Constraints

- Work in a separate worktree. Never switch branches in the theme checkout Steam loads from.
- Ask the user before any step that navigates their Steam client.
- Steam loads the theme from the theme checkout, not this worktree. Try CSS with `sh tools/push.sh`, scripts with `node tools/cdp.js eval`.
- No new npm packages, no build step. Tokens, scales and option load order as in CLAUDE.md; `npm run ci` passes after every task.
- Web pages look the same as before.
- Three PRs, one per phase, each with one area label. Merge only when the user says so. Commits end with the `Co-Authored-By` line.

## Review Focus

1. Steam closed or started without debugging: the doctor says how to fix it, exits 2, writes nothing (Task 4).
2. A view that does not load, or loads something else (offline, logged out, age gate): "not checked", never hundreds of "broken"; `--save` keeps its old entries (Tasks 3, 4).
3. A setting was switched, so an option file is not loaded: not broken (Task 3).
4. A rule was edited or deleted since the baseline: not reported (Task 3).
5. The doctor fails halfway: Steam returns to the view the user was on (Task 4).

## Phase 1: doctor and guard (PR label `client`)

### Task 1: Selector helpers

**Files:** Create `tools/selectors.js`, `test/selectors.test.js`.

**Interfaces (produces, CommonJS):**
- `cssSelectors(css: string): string[]`: unique selectors in order; comments, `@keyframes` and at-rule preludes skipped, rules inside `@media` kept.
- `probeSelector(selector: string): string | null`: what to query to see if the rule's element exists.
- `generatedNames(source: string, ext: ".css" | ".js"): string[]`: unique generated class names; comments ignored.

- [ ] **Step 1: Write the failing tests**

```js
test("splits rules, skipping comments, keyframes and at-rule preludes", () => {
    const css = `/* .no {} */ .a, .b:is(.c, .d) { x: 1 } @media (max-width: 9px) { .e { x: 1 } }
        @keyframes k { from { x: 1 } to { x: 2 } }`;
    assert.deepStrictEqual(cssSelectors(css), [".a", ".b:is(.c, .d)", ".e"]);
});

test("the probe drops interaction states and pseudo-elements", () => {
    const cases = {
        ".a:hover > .b::before": ".a > .b",
        ".a:focus-visible": ".a",
        ".a:not(:hover)": ".a",
        ".a:not(:hover, .x)": ".a:not(.x)",
        ".a:is(:hover, :focus-within) .b": ".a .b",
        ".a > :hover": ".a > *",
        ".a:has(> b:active)": ".a:has(> b)",
        ".a:not(:disabled)": ".a:not(:disabled)",
        "::-webkit-scrollbar-thumb:hover": null,
    };
    for (const [input, out] of Object.entries(cases)) assert.strictEqual(probeSelector(input), out, input);
});

test("finds Steam's generated names and leaves readable ones", () => {
    assert.deepStrictEqual(
        generatedNames("#x .DFhzzTUhoEs- :is(input), ._6-rISlJoUe0-:hover, .-IN79XL9SlI- {}", ".css"),
        ["DFhzzTUhoEs-", "_6-rISlJoUe0-", "-IN79XL9SlI-"]);
    assert.deepStrictEqual(generatedNames(".PagedSettingsDialog_PageListItem, .lumen-card__action-label, .two_column {}", ".css"), []);
    assert.deepStrictEqual(generatedNames('// .Ts7QPz3pNsA-\nq(".Abc12defGHi-"); c.contains("Zyx98wvuTSr-");', ".js"),
        ["Abc12defGHi-", "Zyx98wvuTSr-"]);
});
```

The states are `:hover :active :focus :focus-visible :focus-within :visited`. In `:is()`/`:where()`, one alternative that empties drops the whole pseudo-class; in `:not()` only that alternative goes. A generated name is `(?:_(?=[-0-9])[\w-]{11}|[A-Za-z_-][\w-]{10})-` as a whole class name.

- [ ] **Step 2:** `node --test test/selectors.test.js` fails (module missing).
- [ ] **Step 3:** Implement the three functions.
- [ ] **Step 4:** The same command passes.
- [ ] **Step 5:** Commit `feat(tools): selector helpers for the doctor`.

### Task 2: CI guard for generated names

**Files:** Modify `tools/check.js`, `test/check.test.js`; create `tools/generated-names.json`.

**Interfaces:** Consumes `generatedNames`. The list is a sorted JSON array of names, read from `<root>/tools/generated-names.json` (missing means empty).

- [ ] **Step 1: Write three failing tests** in `test/check.test.js`, using `fixture`/`skin`/`run`:
  - "a new generated class name fails": `a.css` holds `.Abc12defGHi- {}`; status 1, stderr matches `/a\.css: generated class name \.Abc12defGHi-/`.
  - "a listed generated name passes": same plus `tools/generated-names.json` `["Abc12defGHi-"]`; status 0.
  - "a listed name that is gone fails": list only, no use; status 1, matches `/Abc12defGHi- is no longer used/`.
- [ ] **Step 2:** `node --test test/check.test.js` fails on the first and third.
- [ ] **Step 3:** Add the check over the theme's `.css` and `.js` files (the `files` list, minus `preview/` and `docs/`). The failure message ends with `hook on an id, data attribute or role instead`.
- [ ] **Step 4:** Write `tools/generated-names.json` with the names the check now reports (about 33).
- [ ] **Step 5:** `npm run ci` passes. Commit `feat(tools): reject new generated class names`.

### Task 3: Baseline logic

**Files:** Create `tools/baseline.js`, `test/baseline.test.js`.

**Interfaces (produces):**

```js
// Result:   { steam, app, views: { [view]: { files: { [file]: { selectors: string[], matched: string[] } }, anchors: { [name]: boolean } } }, skipped: { [view]: reason } }
// Baseline: { steam, app, views: { [view]: { files: { [file]: string[] /* matched */ }, anchors: string[] /* true */ } } }
compare(baseline, result) // → { broken: [{view, file, selector}], anchors: [{view, name}], notChecked: [{view, reason}] }
toBaseline(result, previous) // → Baseline; previous may be undefined
```

- [ ] **Step 1: Write failing tests**, one each, on a small hand-made baseline:
  - matched before, unmatched now → in `broken`.
  - never matched → not in `broken`.
  - selector no longer in `selectors` → not in `broken`.
  - file absent from the view's `files` → not in `broken`.
  - view in `skipped` → in `notChecked`, and `toBaseline(result, previous)` keeps its previous entry; the same for an absent file.
  - anchor true before, false now → in `anchors`.
- [ ] **Step 2:** `node --test test/baseline.test.js` fails.
- [ ] **Step 3:** Implement. Pure functions, no I/O.
- [ ] **Step 4:** Tests pass. Commit `feat(tools): compare doctor runs against a baseline`.

### Task 4: The doctor

**Files:** Create `tools/doctor.js`, `tools/doctor-views.js`, `test/doctor.test.js`; modify `tools/cdp.js` (export `targets`, `session`, `matcher`; run the CLI only under `require.main === module`; base URL from `LUMEN_CDP`), `package.json` (`"doctor": "node tools/doctor.js"`), `CLAUDE.md`.

**Interfaces:**
- Consumes Tasks 1 and 3.
- `runViews(driver, views, files, app): Promise<Result>`, where `files` is `{ [relPath]: string[] /* selectors */ }` for the CSS that `skin.json` references, and `driver` is `{ current(), open(view), restore(state), evaluate(view, expr), loadedFiles(view) }`, all async.
- A view: `{ name, path?: string, url?: string, ready: string, anchors?: { [name]: expr } }`; `{app}` in `path`/`url` is filled in.

**Decisions:**
- Baseline file `dev/doctor-baseline.json` (git-ignored: it reflects one person's library and settings). `steam` comes from `<theme>/../../../steamui/changelist.txt`, else `"unknown"`.
- `open`: client views `SteamUIStore.Navigate(path)`, web views `MainWindowBrowserManager.LoadURL(url)` (the target's existence is enough, it need not be on screen). Poll `ready` every 250 ms for up to 15 s, then settle 1.5 s. `ready` also checks `location.pathname` (client: `MainWindowBrowserManager.m_lastLocation.pathname`).
- `restore`: a web view goes back with `LoadURL(m_URL)`, a client view with `Navigate(pathname)`.
- A file applies to a view if its stylesheet href holds `/themes/Lumen/<path>`; for web views also if a `skin.json` patch matches the URL.
- Probing evaluates `shared/names.js` first, then queries `LumenSel(probeSelector(s))`. A selector that throws counts as unmatched.
- Views: `library-home`, `library-game`, `library-downloads`, `store-front`, `store-app`, `search`, `charts`, `wishlist`, `cart`, `community-hub`, `workshop`, `market`. Public web views use app 4000; `library-game` uses the baseline's `app`, else the last played game.
- Anchors: `library-home` `.lumen-news`, `.lumen-shelves`, `#lumen-friends-dock`, two or more `.SuperNavMenu .MenuButton`; `store-app` `.lumen-hero`.
- CLI: `doctor [--save] [--unmatched]`; `doctor hooks <target> <name…>` prints, for the first two elements of each class name and five ancestors: tag, id, `data-*`, `role`, `aria-*`, `name`, `type`, `href`; `doctor same <target> <selectorA> <selectorB>` prints `same (n elements)` or the two counts. Exit 0 nothing broke, 1 broke, 2 cannot run.

- [ ] **Step 1: Write failing tests** with a fake driver:

```js
test("a view that never gets ready is skipped, not counted", async () => {
    const r = await runViews(fake({ ready: false }), [view("cart")], { "a.css": [".a"] }, 4000);
    assert.deepStrictEqual(r.views, {});
    assert.ok(r.skipped.cart);
});

test("a failing view does not stop the others, and Steam goes back", async () => {
    const driver = fake({ throwsIn: "one" });
    const r = await runViews(driver, [view("one"), view("two")], { "a.css": [".a"] }, 4000);
    assert.ok(r.skipped.one);
    assert.ok(r.views.two);
    assert.deepStrictEqual(driver.restored, [driver.start]);
});

test("without the debug port it says what to do and writes nothing", () => {
    const r = spawnSync(process.execPath, [doctor, "--save"], { env: { ...process.env, LUMEN_CDP: "http://127.0.0.1:1", LUMEN_BASELINE: file }, encoding: "utf8" });
    assert.strictEqual(r.status, 2);
    assert.match(r.stderr, /\.cef-enable-remote-debugging/);
    assert.ok(!fs.existsSync(file));
});
```

`fake` and `view` are helpers in the test file. `LUMEN_BASELINE` overrides the baseline path.

- [ ] **Step 2:** `node --test test/doctor.test.js` fails.
- [ ] **Step 3:** Implement. Add two lines about `npm run doctor` to CLAUDE.md under "Working against the live Steam client".
- [ ] **Step 4:** `npm run ci` passes. Commit `feat(tools): doctor reports what a Steam update broke`.
- [ ] **Step 5 (ask first):** `npm run doctor -- --save` against the live client, then `npm run doctor` again. Expected: exit 0 and nothing broken. Anything reported on the second run is flaky: fix its view's `ready`. List the views that were not checked in the PR.

## Phase 2: web pages (PR label `store`)

**Hook procedure**, for each name in a task:
1. `node tools/doctor.js hooks <target> <names>` on the page.
2. Take the first hook that exists: id, `data-` attribute, `role`/`aria-`/`href`/`name`, `:has()` anchored on one of those, a `lumen-*` class from a script.
3. `node tools/doctor.js same <target> "<old selector>" "<new selector>"` must print `same`.
4. Replace the selector, remove the name from `tools/generated-names.json`, run `npm run ci`.

An element that cannot be found on a page showing that state: delete the rule. A page or state that cannot be reached: keep the name and say so in the PR.

**Only if a hook needs a script:** create `store/anchors.js` (IIFE, `window.__lumenAnchors` guard, rAF `MutationObserver`; table `ANCHORS = [["lumen-<area>-<part>", () => Element[]]]`, `window.LumenAnchors = { tag() }`), add a `skin.json` patch `^https://(store\.steampowered|steamcommunity)\.com/.*` for it, and test each entry in `test/store-anchors.test.js` against markup trimmed from the live page.

Each task: run the procedure, then commit.

- [ ] **Task 5: wishlist.** `store/wishlist.css`, 7 names, target `store.steampowered.com/wishlist`. Needs an item with a single and one with a stacked discount. Commit `fix(store): wishlist styling survives Steam builds`.
- [ ] **Task 6: store shell, charts, cart.** `store/browse.css`: `WCG-2-OYepA-`, `eyl2vUlQWEs-`, `uQeikjci8I0-` (shell of charts and wishlist), `-IN79XL9SlI-`, `_6-rISlJoUe0-` (charts), `nfxC9n3FRVE-` (cart). Commit `fix(store): charts and cart styling survive Steam builds`.
- [ ] **Task 7: workshop and market.** `webkit.css`, the block headed "React Workshop results and Market controls", targets `steamcommunity.com`. Commit `fix(store): community styling survives Steam builds`.
- [ ] **Task 8: app page.** `webkit.css`, `GMZfIVrEZB0-` in the right column and the `#app_reviews_hash` block. Commit `fix(store): review styling survives Steam builds`.

## Phase 3: dead rules (PR labels `library`, `bug`)

### Task 9: Start block in the Classic layout

**Files:** Modify `js/library-home.js` (`mountInline`, `mount`), `test/library-home.test.js`.

**Interfaces:** `mountInline(games, news, shelves)`, fed from `tagLibrary()`.

- [ ] **Step 1: Change the fixture and the first test.** `home` becomes a news section without shelves, `<div id="home"><div class="updates"><div class="hd">What's New</div><div role="list">${card(1)}</div></div></div>` (move `card` above it), and the assertion expects `nextElementSibling.className === "updates"`. Add a test "the start block sits above the whole news section" with `steamHome()`: the next sibling of `.lumen-home--inline` is `.b300`.
- [ ] **Step 2:** `node --test test/library-home.test.js` fails.
- [ ] **Step 3:** Insert before the news section: the highest ancestor of the news list that does not also contain the shelves; without shelves, the list's parent. Remove `.UpdatesContainer`.
- [ ] **Step 4:** `npm run ci` passes. Look at it in the Classic layout (ask before changing the user's settings). Commit `fix(library): start block shows again in the Classic layout`.

### Task 10: Remove dead rules

**Files:** Modify `client.css`; `options/*.css` only where the same applies.

- [ ] **Step 1 (ask first):** `npm run doctor -- --unmatched`.
- [ ] **Step 2:** Start with the library home rules (`.UpdatesContainer`, `.PartnerEventRow…`, `.ShowcaseHeader`, `.CollectionDropDown`, `.SortingDropDown`). For each, open the view it was written for and confirm its element is gone. Unmatched alone is no reason: menus and dialogs never match.
- [ ] **Step 3:** Delete them. `npm run ci` passes and `npm run doctor` reports nothing broken.
- [ ] **Step 4:** Commit `style: drop rules that match nothing`; list the removed blocks in the PR.
