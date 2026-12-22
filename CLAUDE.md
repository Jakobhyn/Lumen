# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Lumen is a theme for the Steam desktop client, loaded by [Millennium](https://steambrew.app). The theme itself is plain CSS and browser JS with no build step. The npm packages are dev tooling only: lint, tests and checks. The repo lives inside the Steam install at `Steam/millennium/themes/Lumen`, so edits on disk are what Steam loads on its next start.

The design is Lumen's own: calm dark surfaces, rounded shapes, one accent color and cinematic game pages. The README, the theme description, code comments and PR texts describe it in Lumen's own terms, not as the style of another design system or theme. Do not copy code from other Millennium themes; reimplement ideas in our own code.

## Commands

```sh
npm ci                                      # dev tooling
npm run ci                                  # everything CI runs: check, lint, test
npm run check                               # tools/check.js (see below)
npm run lint                                # ESLint (scripts) + Stylelint (CSS)
npm test                                    # node:test + jsdom, all of test/*.test.js
node --test test/store-hero.test.js         # one test file
node --test --test-name-pattern="viewer" test/store-hero.test.js   # one test
```

On Windows, `node --test test/` does not work; use the quoted glob as in `npm test`.

## How Millennium loads the theme

`skin.json` is the manifest:
- **`Patches`** match a window title (`^Steam$`, `^Friends List$`, `^Sign in to Steam$`, menus, …), a page URL (`^https://store\.steampowered\.com/…`) or a class (`.ModalDialogPopup`). A match injects `TargetCss`/`TargetJs` into that window or page.
- **`Conditions`** are the user settings. Each value can inject an `options/*.css` file and/or a JS file, scoped by `affects` patterns. JS options read their mode from CSS variables that the option CSS sets, e.g. `--lumen-hero`, `--lumen-header`.
- **`RootColors`** (`root-colors.css`) holds only opaque `#rrggbb` values; anything else breaks Steam's start.

Two load-order rules that cause real bugs:
- **Option files load before the base CSS** (`tokens.css`, `client.css`, `webkit.css`). An option rule with the same selector as a base rule loses on shared properties, so make option selectors more specific (e.g. a doubled class `.BottomBar.BottomBar`). `tools/check.js` fails CI on such collisions.
- `skin.json` (new patches, new conditions) is only re-read when Steam restarts.

## Layout of the code

- **`tokens.css`**: design tokens, injected everywhere. Use them rather than raw values:
  - **Colors:** five base colors (`frame`, `bg`, `layer`, `layer-2`, `text`) plus the accent; every other color is mixed from them. Steam's own color ramps are mapped here too.
  - **Type:** five sizes `--lumen-fs-small|body|section|title|display` (12/14/18/32/44), weights 400 and 600, sentence case, no tracking.
  - **Spacing:** padding, margin and gap on the 4px grid (4, 8, 12, 16, 24, 32, 48).
  - **Motion:** `--lumen-dur-fast` for hover and color, `--lumen-dur` for opening and moving, `--lumen-dur-slow` for the trailer. Hover changes color only; the one exception is the Animations setting (`options/animations.css`), where covers and store capsules rise by `--lumen-lift` and their art grows by `--lumen-zoom`, all behind `prefers-reduced-motion`.
  - **Focus:** `--lumen-focus-ring` and `--lumen-focus-offset`.
  - **Accent:** reserved for Play and primary actions, selection and progress.
- **`client.css`**: all client windows (main window, friends, menus, dialogs). Organized in `/* ---- Section ---- */` blocks per area.
- **`webkit.css`**: store and community pages.
- **`signin.css`**: the sign-in / account-chooser window.
- **`options/`**: CSS switched on by settings: accent presets, compact header, cinematic library page, floating bottom bar, store hero modes, animations.
- **`store/`**: the cinematic store app page (`hero.js`/`hero.css`: hero, facts row, media strip, viewer) and store browsing (`browse.css`, `hover.js`). `marks.js` finds the pieces of Steam's React pages by what they hold (a link with a picture in it) and names them in `data-lumen-is`; the CSS uses `[data-lumen-is~="row"]`. It must load before `recolor.js`.
- **`js/`**: main-window scripts. Each is an IIFE guarded by a `window.__lumen*` flag and re-mounts through a rAF-throttled `MutationObserver`, because Steam's React UI re-renders and replaces nodes.
- **`shared/dash.js`**: `window.LumenDash`, a small MSE DASH player for Steam trailers (video-only for background trailers, with audio for the store viewer). Used by store and library.

Patterns that span files:
- **Selectors:** Steam's React UI has hashed class names next to stable semantic ones (`.AppDetailsMain`, `.PlayBar`, `.SectionItem`, `.friend`, …). Target the semantic ones, or page structure; never the hashed names.
- **Client data and actions:** main-window scripts reach them through the shared context `window.opener`:
  - `collectionStore` and `appStore` for games.
  - `appDetailsStore.Get{Hero,Logo}ImagesForAppId` for library art; relative `/assets/...` paths need the `https://steamloopback.host` prefix.
  - `downloadsStore` for the download queue.
  - `SteamUIStore.Navigate('/library/app/<id>')` for navigation.
  - `SteamClient.Apps.RunGame` to start a game.
  - `SteamClient.Downloads.*`, whose calls take the remote client id (`downloadsStore.CurrentViewingRemoteClientID`) as the last argument; without it they silently do nothing.
- **Labels:** script-made labels follow Steam's language from the `LANGUAGE` URL parameter, with English plus German at least.
- **Accent:** colors use `--lumen-accent` (set by the accent option files) and `color-mix()` for tints. "Game" (the default) is light without a game; on game pages `window.LumenGameColor` (`shared/game-color.js`) sets the accent from the game's art.

## Tests

`test/helpers.js` builds a jsdom page (`page(html, { url, vars })`) and evals a theme script into it (`load(w, "js/x.js")`):
- **Settings:** CSS variables that settings set are passed through `vars`.
- **Steam's shared context:** stub it with `Object.defineProperty(w, "opener", { value: {...} })`.
- **Timing:** `tick(ms)` waits for the rAF/MutationObserver cycle.

Fixtures are trimmed copies of real Steam markup.

`tools/check.js` (also run by CI and the release workflow) verifies:
- `skin.json` fields, condition defaults, and that every referenced file exists.
- CSS `url()`s resolve.
- Scripts pass `node --check`.
- RootColors values are `#rrggbb`.
- Theme CSS stays on the type, spacing and motion scales.
- Option rules collide with no base rules.
- No `:has()` rule for the main window ends in, or looks for, only tags and positions (`> div`, `> *`, `svg`): each one makes Chromium go through most of the window on every DOM change. Prefer a rare class; one that Steam uses everywhere (`.Icon`, `.Panel`) is slow too, and the check cannot see that. CSS that store pages load, option files included, may not look for attributes in `:has()` either; add a mark to `store/marks.js`.
- With `--tag vX.Y.Z`, the tag matches `skin.json`'s `version`.

`LUMEN_ROOT=<dir>` points it at a fixture.

## Working against the live Steam client

Steam exposes CEF remote debugging on `127.0.0.1:8080` when an empty file `Steam/.cef-enable-remote-debugging` exists at start. Steam deletes that file on every start, so recreate it before a restart. A full quit (Steam → Exit) is needed for a restart.

```sh
node tools/cdp.js list                                  # windows and pages
node tools/cdp.js eval "^Steam$" -e "document.title"    # run JS in a window ("^…$" = exact title, else substring of title/URL)
node tools/cdp.js shot "^Friends List$" dev/x.png       # screenshot (hangs while the window is minimized; use a timeout)
node tools/cdp.js click "^Steam$" 400 300               # real mouse click at CSS px
sh tools/push.sh "^Steam$" dev/.combo.css               # live-inject CSS as <style id="lumen-dev">
```

- **After a Steam update:** `npm run doctor` visits library, store and community views in the running client and lists what stopped matching since the last `npm run doctor -- --save` (baseline in `dev/`, one per machine). It moves the Steam window, so save a baseline while things work. A view seen with other Lumen settings than then is not compared; save again after changing one. A rule for something that shows only in some states (a friend away, a finished download, a full cart) can be listed after an ordinary day, so look before fixing it. `node tools/doctor.js hooks|same` help to find a stable replacement for a selector.
- **No generated class names:** `tools/check.js` rejects new ones; `tools/generated-names.json` lists those still in use and only shrinks.
- **Live CSS:** when pushing CSS to the main window, concatenate in Millennium's order, options first and then `client.css`: `cat options/header-compact.css options/library-cinematic.css options/bottom-floating.css client.css > dev/.combo.css`.
- **Live JS:** to inject a script, reset its `window.__lumen*` guard first.
- **Never** call `location.reload()` on the `Steam` main window: it closes the window and needs a full Steam restart. Navigating store pages, or `SteamUIStore.Navigate` in the library, is fine.
- **Scratch:** `dev/` is git-ignored scratch space for probes and screenshots.

## Repo workflow

- **Branch protection:** `main` is protected (ruleset "Protect main"). Every change goes through its own PR, and the required checks are Validate, Lint, Test, CodeQL and Dependency review. The branch must be up to date, and review threads must be resolved.
- **Merging:** only after the user says so (usually "Ja, mergen") and CI is green. Use `gh pr merge <n> --merge --match-head-commit <full sha>`.
- **Releases:** bump `version` in `skin.json`, merge, then push a tag `vX.Y.Z`. The Release workflow publishes `Lumen.zip` without `tools/` or `test/`. The generated notes are grouped by `.github/release.yml`, so give each PR one area label (`library`, `store`, `client`, `settings`) and `bug` or `documentation` where it fits; after publishing, write a short summary above the list by hand with `gh release edit`.
- **Steam updates:** `.github/workflows/steam-watch.yml` runs `tools/steam-watch.js` daily and opens a `steam-update` issue, assigned to the owner, when Valve ships a new Windows client. Check with `npm run doctor`, then close it. It does not see store and community pages changing without a client update.
- **Commit author:** the GitHub noreply address that git is already configured with; do not use the user's private email.
- **Parked ideas** go into GitHub issues in the "Later" milestone.
