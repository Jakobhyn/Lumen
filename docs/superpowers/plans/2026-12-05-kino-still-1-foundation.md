# Kino und Still, Schritt 1: Fundament – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lay the groundwork for the redesign:
- tokens for floating glass, pill shapes and links;
- a new accent setting "Game" as the default (light primary without a game);
- a tested `shared/game-color.js` that picks a readable accent from a game's art;
- a one-time switch from the old "Windows" default to "Game".

**Architecture:**
- **Accent option.** "Game" is one more accent option file. It sets a light preset and a mode variable `--lumen-accent-mode: game`.
- **Game color.** `window.LumenGameColor` is a side-effect-free library, loaded into the main window and store app pages. Schritt 2 (library) and Schritt 3 (store) call it to set `--lumen-accent-preset` / `--lumen-on-accent` inline on `:root`, only while the mode is `game`. Every derived token (hover, selection, Steam's ramps) follows on its own.
- **Migration.** It lives in `js/lumen-settings.js`, which already talks to Millennium.

**Tech Stack:**
- Plain CSS and browser JS (IIFE, no build).
- Tests: `node:test` + jsdom (`test/helpers.js`).
- Checks: ESLint/Stylelint and `tools/check.js`.

**Spec:** `docs/superpowers/specs/2026-12-05-kino-still-redesign-design.md`

## Global Constraints

- **Code style:** no build step, plain CSS and browser JS. Each script is an IIFE guarded by a `window.__lumen*` / `window.Lumen*` check.
- **Selectors:** Steam's semantic classes only, never hashed class names.
- **Option CSS vs. base CSS:** option files load before base CSS. An option rule must not share a selector with a base rule on the same property; `tools/check.js` fails otherwise.
- **Scales in theme CSS (tokens.css excepted):**
  - font sizes via `--lumen-fs-*`;
  - spacing on 0/1/2/4/8/12/16/24/32 or ≥48px;
  - durations via `--lumen-dur-fast|--lumen-dur|--lumen-dur-slow`;
  - no uppercase, no letter-spacing.
- **Motion:** hover changes color only.
- **Light accent without a game:** `#ececec`, ink `#111111`.
- **Game color rule (from the spec):**
  - keep the art's most colorful, not-too-dark hue;
  - saturation at least 60 %;
  - lightness clamped to 58–68 %;
  - ink dark or light by luminance;
  - contrast between accent and ink ≥ 4.5:1, else adjust;
  - no colorful pixel → `null` (light accent stays).
- **Cache:** `localStorage` per app id.
- **Migration:** only a saved `"Windows"` moves to `"Game"`, once; other saved choices stay.
- **Labels:** labels in the settings page follow Steam's language, English + German.
- **Workflow:**
  - Work on branch `feat/kino-still-foundation`; one PR against `main`.
  - Commit author: the configured noreply address.
  - Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - The PR body ends with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
  - Merge only on the user's word.

## Review Focus

1. **Black-and-white or very dark art.** `pick` returns `null` and the light accent stays. Never a muddy grey "color". (Task 3 test.)
2. **Transparent pixels** (logo PNGs, letterboxing) must not win the pick. (Task 3 test.)
3. **Bright yellow art (Cyberpunk).** Ink is dark and contrast ≥ 4.5:1. Never white text on yellow. (Task 3 test.)
4. **Broken art.** An image that fails to load, or a canvas that can't be read (tainted, no 2D context), resolves `null` and never throws into Steam's UI. A corrupt cache entry is ignored and overwritten. (Task 4 tests.)
5. **Millennium not answering at startup.** The migration must not set its "done" flag. It tries again on the next start, and it never touches a user who picked Mint/Amber/… or Custom. (Task 5 tests.)

---

## File Structure

- **Create:**
  - `options/accent-game.css`: the "Game" accent option, a light preset and the mode variable.
  - `shared/game-color.js`: `window.LumenGameColor`, which picks, caches and applies a game's accent.
  - `test/game-color.test.js`: tests for `shared/game-color.js`.
- **Modify:**
  - `tokens.css`: float/pill/link tokens.
  - `webkit.css`: link rules use `--lumen-link`.
  - `skin.json`: "Game" value and default; load `shared/game-color.js`.
  - `js/lumen-settings.js`: Game swatch, labels, one-time migration.
  - `test/lumen-settings.test.js`: swatch and migration tests.
  - `CLAUDE.md`: one line on the Game accent and `LumenGameColor`.

---

### Task 1: Tokens for floating glass, pills and links

**Files:**
- Modify: `tokens.css` (the `:root` token block, after `--lumen-glass-hover` at line 35 and after the accent block at lines 46–53)
- Modify: `webkit.css` lines 375, 410, 421, 482, 759 (the five rules that color links with `var(--lumen-accent)`)

**Interfaces:**
- Produces, on `:root` in `tokens.css`:
  - `--lumen-float: color-mix(in srgb, var(--lumen-layer) 55%, transparent)`
  - `--lumen-float-edge: color-mix(in srgb, var(--lumen-text) 9%, transparent)`
  - `--lumen-float-blur: 24px`
  - `--lumen-radius-pill: 999px`
  - `--lumen-link: var(--lumen-accent)`
- Schritte 2–4 build the glass pills from `--lumen-float*` and `--lumen-radius-pill`.

- [ ] **Step 1: Add the five tokens to `tokens.css`** with a one-line comment each ("Floating bars over pictures: glass pill", "Links; the Game accent turns them into text color").
- [ ] **Step 2: Replace `var(--lumen-accent)` with `var(--lumen-link)`** in the five `webkit.css` link rules listed above. Leave non-link accent uses alone.
- [ ] **Step 3: Verify.** Run `npm run ci`. Expected: `✓ Lumen 0.1.0: …` from check, lint clean, all tests pass.
- [ ] **Step 4: Commit.** Message: `feat(tokens): floating glass, pill radius and link tokens`.

### Task 2: The "Game" accent option as default

**Files:**
- Create: `options/accent-game.css`
- Modify: `skin.json` (`Conditions.Accent`)
- Modify: `js/lumen-settings.js` (`SWATCH` at line 64, `T.accentNote` at lines 33/49)
- Modify: `client.css` (settings swatch section near line 2288)
- Modify: `CLAUDE.md` (Accent bullet under tokens.css)
- Test: `test/lumen-settings.test.js`

**Interfaces:**
- Produces:
  - `--lumen-accent-mode: game` on `:root` when "Game" is chosen. Absent otherwise.
  - `--lumen-accent-preset: #ececec` and `--lumen-link: var(--lumen-text)` under "Game".
  - Condition value name `"Game"`.
  - `SWATCH.Game` in `js/lumen-settings.js`.

- [ ] **Step 1: Write the failing test** in `test/lumen-settings.test.js`. Add `Game: {}` as the first value of `CONDITIONS.Accent` and set `default: "Game"`.

```js
test("the Game accent has its own swatch and previews the light accent", async () => {
    const { w } = client({ Accent: "Game" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    const game = $(w, '.lumen-settings__swatch[aria-label="Game"]');
    assert.ok(game.classList.contains("is-game"));
    assert.strictEqual(game.getAttribute("aria-checked"), "true");
    game.click();
    assert.strictEqual(w.document.documentElement.style.getPropertyValue("--lumen-accent-preset"), "#ececec");
});
```

- [ ] **Step 2: Run the test to verify it fails.** Run `node --test --test-name-pattern="Game accent" test/lumen-settings.test.js`. Expected: FAIL (no `is-game` class).
- [ ] **Step 3: Implement the option.**
  - `options/accent-game.css`:

    ```css
    :root { --lumen-accent-preset: #ececec; --lumen-accent-mode: game; --lumen-link: var(--lumen-text); }
    ```

  - `skin.json`:
    - Add `"Game": { "TargetCss": { "affects": [".*"], "src": "options/accent-game.css" } }` as the first value of `Accent` and set `"default": "Game"`.
    - New description: `"The accent color for buttons, selection and links. Game takes it from each game's art and stays light elsewhere. Custom uses the color from the Colors page."`
  - `SWATCH`:
    - `Game: "#ececec"`.
    - The swatch button gets class `is-game` (like `is-custom`).
  - `client.css`: `.lumen-settings__swatch.is-game` shows a conic multi-hue ring around a light center, so it reads as "from the game".
  - `T.accentNote`:
    - DE: `"Auswahl, Links, Fortschritt und die wichtigsten Knöpfe. „Game“ nimmt die Farbe aus dem jeweiligen Spiel."`
    - EN: `"Selection, links, progress and the main buttons. Game takes the color from each game."`
  - `CLAUDE.md`: add to the Accent bullet: `"Game" (default) is light without a game; on game pages LumenGameColor sets the accent from the art.`
- [ ] **Step 4: Run the tests to verify they pass.** Run `npm test` and `npm run check`. Expected: PASS. The check accepts default `Game` and the new file.
- [ ] **Step 5: Commit.** Message: `feat(accent): Game accent as the new default`.

### Task 3: Picking a readable accent from pixels

**Files:**
- Create: `shared/game-color.js`
- Test: `test/game-color.test.js`

**Interfaces:**
- Produces on `window.LumenGameColor`:
  - `pick(data: Uint8ClampedArray /* RGBA */) -> { accent: "#rrggbb", ink: "#111111" | "#ffffff" } | null`
  - `contrast(a: "#rrggbb", b: "#rrggbb") -> number` (WCAG ratio)

- [ ] **Step 1: Write the failing tests** in `test/game-color.test.js`. Build pixel arrays in the test with a helper `px(...rgba)`. Load the script with `page("", { url: "https://steamloopback.host/index.html" })` + `load(w, "shared/game-color.js")`.

```js
test("keeps the art's hue and lifts it to a button tone", () => {
    const c = w.LumenGameColor.pick(px([20,30,90,255], [40,40,40,255]));   // dark blue + grey
    const { h, s, l } = hsl(c.accent);
    assert.ok(h > 220 && h < 240); assert.ok(s >= 0.6); assert.ok(l >= 0.58 && l <= 0.68);
});
test("black-and-white art gives no color", () => {
    assert.strictEqual(w.LumenGameColor.pick(px([0,0,0,255], [128,128,128,255], [250,250,250,255])), null);
});
test("transparent pixels never win", () => {
    const c = w.LumenGameColor.pick(px([255,0,0,0], [30,140,60,255]));
    assert.ok(hsl(c.accent).h > 100 && hsl(c.accent).h < 160);
});
test("bright yellow gets dark ink and readable contrast", () => {
    const c = w.LumenGameColor.pick(px([253,246,0,255]));
    assert.strictEqual(c.ink, "#111111");
    assert.ok(w.LumenGameColor.contrast(c.accent, c.ink) >= 4.5);
});
test("every hue ends up readable", () => {
    for (let h = 0; h < 360; h += 15) {
        const c = w.LumenGameColor.pick(px(rgbFromHsl(h, 0.9, 0.4)));
        assert.ok(w.LumenGameColor.contrast(c.accent, c.ink) >= 4.5, `hue ${h}`);
    }
});
```

- [ ] **Step 2: Run the tests to verify they fail.** Run `node --test test/game-color.test.js`. Expected: FAIL (`LumenGameColor` undefined).
- [ ] **Step 3: Implement `pick` and `contrast`** in `shared/game-color.js`, as an IIFE guarded by `if (window.LumenGameColor) return;`.
  - **Scoring** (the algorithm proven in the drafts):
    - Skip pixels with alpha < 128.
    - Value `v = max/255`, saturation `s = (max-min)/max`.
    - Score `s² · (v > 0.45 ? 1 : v)`; keep the highest.
    - If the best `s < 0.25` → `null`.
  - **Lift:**
    - Convert the winner to HSL.
    - `s = max(s, 0.6)`, `l = clamp(l, 0.58, 0.68)`.
  - **Ink:**
    - Pick whichever of `#111111` / `#ffffff` has the higher contrast.
    - If that is < 4.5, raise `l` in steps of 0.02 (dark ink) up to 0.85 until ≥ 4.5.
- [ ] **Step 4: Run the tests to verify they pass.** Run `node --test test/game-color.test.js`. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(game-color): pick a readable accent from a game's art`.

### Task 4: Reading art, caching, applying; loading the library

**Files:**
- Modify: `shared/game-color.js`
- Modify: `skin.json` (Patches: add `shared/game-color.js` next to `shared/dash.js` for `^(Steam|Steam Games List)$` and `^https://store.steampowered.com/app/.*`)
- Test: `test/game-color.test.js`

**Interfaces:**
- Consumes: `pick` from Task 3.
- Produces on `window.LumenGameColor`:
  - `fromImage(url: string, appId: string|number) -> Promise<{accent, ink} | null>`
    - Cache key `lumen.gameColor.<appId>`, value JSON `{accent, ink}`.
    - Sampling: draw the image onto a 48×27 canvas with `crossOrigin = "anonymous"`.
  - `enabled() -> boolean`: true when `getComputedStyle(document.documentElement).getPropertyValue("--lumen-accent-mode").trim() === "game"`.
  - `apply(color: {accent, ink} | null) -> void`
    - When `enabled()` and `color` is set: put `--lumen-accent-preset` = accent and `--lumen-on-accent` = ink inline on `document.documentElement`.
    - When `color` is `null`, or when not enabled: remove both inline properties.
- Schritte 2 and 3 call `fromImage(...).then(apply)` on entering a game page and `apply(null)` on leaving it.

- [ ] **Step 1: Write the failing tests:**

```js
test("a cached color comes back without loading the picture", async () => {
    w.localStorage.setItem("lumen.gameColor.620", JSON.stringify({ accent: "#54bcd4", ink: "#111111" }));
    let loads = 0; w.Image = class { set src(_) { loads++; } };
    assert.deepStrictEqual({ ...await w.LumenGameColor.fromImage("x.jpg", 620) }, { accent: "#54bcd4", ink: "#111111" });
    assert.strictEqual(loads, 0);
});
test("a corrupt cache entry is ignored", async () => {
    w.localStorage.setItem("lumen.gameColor.1", "{oops");
    w.Image = class { set src(_) { setTimeout(() => this.onerror(), 0); } };
    assert.strictEqual(await w.LumenGameColor.fromImage("x.jpg", 1), null);
});
test("a picture that fails to load gives null", async () => { /* Image stub calls onerror → null, no throw */ });
test("an unreadable canvas gives null", async () => { /* Image stub calls onload; jsdom has no 2D context → null */ });
test("apply only acts in Game mode and clears on null", () => {
    const root = w.document.documentElement;
    w.LumenGameColor.apply({ accent: "#d45e54", ink: "#111111" });
    assert.strictEqual(root.style.getPropertyValue("--lumen-accent-preset"), "");   // mode not set
    root.style.setProperty("--lumen-accent-mode", "game");
    w.LumenGameColor.apply({ accent: "#d45e54", ink: "#111111" });
    assert.strictEqual(root.style.getPropertyValue("--lumen-accent-preset"), "#d45e54");
    assert.strictEqual(root.style.getPropertyValue("--lumen-on-accent"), "#111111");
    w.LumenGameColor.apply(null);
    assert.strictEqual(root.style.getPropertyValue("--lumen-accent-preset"), "");
});
```

- [ ] **Step 2: Run the tests to verify they fail.** Run `node --test test/game-color.test.js`. Expected: FAIL on the new tests.
- [ ] **Step 3: Implement `fromImage`, `enabled` and `apply`.**
  - Wrap the canvas read in `try/catch` → `null`.
  - Store only a successful pick.
- [ ] **Step 4: Add the two Patches to `skin.json`.** Run `npm run ci`. Expected: all green.
- [ ] **Step 5: Commit.** Message: `feat(game-color): read, cache and apply a game's color`.

### Task 5: One-time switch from "Windows" to "Game"

**Files:**
- Modify: `js/lumen-settings.js` (after the `call` helper, run once on load)
- Test: `test/lumen-settings.test.js`

**Interfaces:**
- Consumes: `call`, `save` and `liveApply` already in `js/lumen-settings.js`.
- Produces: the `localStorage` flag `lumen.accentMigrated = "1"`.

- [ ] **Step 1: Write the failing tests:**

```js
test("a saved Windows accent moves to Game once", async () => {
    const { w, calls } = client({ Accent: "Windows" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    assert.deepStrictEqual({ ...calls.find(c => c[0] === "Core_ChangeCondition")[1] }, { theme: "Lumen", newData: "Game", condition: "Accent" });
    assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), "1");
});
test("a chosen color is left alone", async () => {
    const { w, calls } = client({ Accent: "Mint" });
    load(w, "js/lumen-settings.js"); await tick(30);
    assert.ok(!calls.some(c => c[0] === "Core_ChangeCondition"));
});
test("the switch happens only once", async () => {
    const { w, calls } = client({ Accent: "Windows" });
    w.localStorage.setItem("lumen.accentMigrated", "1");
    load(w, "js/lumen-settings.js"); await tick(30);
    assert.ok(!calls.some(c => c[0] === "Core_ChangeCondition"));
});
test("no flag when Millennium does not answer", async () => {
    const w = page("", { url: "https://steamloopback.host/index.html" }); w.document.title = "Steam";
    Object.defineProperty(w, "opener", { value: {} });
    load(w, "js/lumen-settings.js"); await tick(30);
    assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), null);
});
```

- [ ] **Step 2: Run the tests to verify they fail.** Run `node --test --test-name-pattern="Windows|chosen color|only once|does not answer" test/lumen-settings.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement `migrateAccent()`** in `js/lumen-settings.js`.
  - Only in the `Steam` window, not in menus.
  - Flow:
    - If the flag is set, return.
    - Otherwise read `Core_GetStartConfig`.
    - If `conditions.Lumen.Accent === "Windows"`, `save("Accent", "Game", ok => …)`. On `ok`, call `liveApply` with the Accent condition from `Core_GetActiveTheme`.
    - Set the flag only when the read succeeded and either no change was needed or the save succeeded.
  - All errors are swallowed with `console.warn("[Lumen] settings:", e)`.
- [ ] **Step 4: Run the tests to verify they pass.** Run `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(settings): move the old Windows default to Game once`.

### Task 6: Live check and PR

- [ ] **Step 1: Prepare a restart.**
  - Create an empty `Steam/.cef-enable-remote-debugging`.
  - Ask the user for a full Steam restart (Steam → Exit, start again). `skin.json` changed.
- [ ] **Step 2: Verify in the main window.** Run `node tools/cdp.js eval "^Steam$" -e "getComputedStyle(document.documentElement).getPropertyValue('--lumen-accent-mode')"`. Expected: `game`.
- [ ] **Step 3: Check the sample color.** Run `node tools/cdp.js eval "^Steam$" -e "LumenGameColor.fromImage('https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/library_hero.jpg', 1091500).then(JSON.stringify)"`. Expected: a yellow accent with ink `#111111`.
- [ ] **Step 4: Take screenshots** with `node tools/cdp.js shot "^Steam$" dev/foundation.png` and a store app page.
  - Expected: buttons, selection and progress are light. No purple anywhere. Lumen settings show the Game swatch as chosen.
- [ ] **Step 5: Open the PR.**
  - Commit the spec and this plan: `docs: Kino und Still design and foundation plan`.
  - Push `feat/kino-still-foundation` and open the PR with a short German summary for the user and an English body in Lumen's own terms.
  - Report CI. Merge only on "Ja, mergen".

---

Schritte 2 (Bibliothek), 3 (Store-Seite) und 4 (Rest) get their own plans once this PR is merged. They need live probing of the selectors first.
