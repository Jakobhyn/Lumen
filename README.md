![Lumen: the library page of a game, with its trailer behind the logo](docs/screenshots/library-game.jpg)

# Lumen

**A calm, dark theme for the Steam desktop client, built for [Millennium](https://steambrew.app).**

Quiet surfaces, soft rounded shapes and one accent color. The game is what carries the color: its trailer plays behind the logo on the library page and across the whole store page, and the accent follows the game's own art.

[![Millennium theme](https://img.shields.io/badge/Millennium-theme-60cdff?style=flat-square&labelColor=1f1f1f)](https://steambrew.app)
[![Release](https://img.shields.io/github/v/release/Jakobhyn/Lumen?style=flat-square&labelColor=1f1f1f&color=60cdff)](https://github.com/Jakobhyn/Lumen/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Jakobhyn/Lumen/ci.yml?branch=main&style=flat-square&labelColor=1f1f1f&label=CI)](https://github.com/Jakobhyn/Lumen/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Jakobhyn/Lumen?style=flat-square&labelColor=1f1f1f&color=3a3a3a)](LICENSE)

## Highlights

- **Cinematic game pages.** In the library, the store trailer fills the first screen behind a large logo and a bigger play bar. In the store, it fills a full-width stage with the price and purchase controls beside it.
- **The game's color.** With the default *Game* accent, buttons, progress and selection take their color from the game you are looking at. Or pick a preset, or any color you type as hex.
- **Calm everywhere else.** Neutral greys instead of Steam's blue tones, rounded cards, the Windows system font and one set of buttons and menus. Hover changes color, nothing glows.
- **Yours to switch.** Trailers can stay still until you press play, the bottom bar can float, the tabs can move into a slim sidebar. See [Settings](#settings).

## Screenshots

**Library page.** The game fills the first screen: logo, play bar with last played, playtime and achievements, and *More* to glide down to activity.

![Library game page](docs/screenshots/library-game.jpg)

**In motion.** The accent follows the game. Click through your library and the play button, the selection and the rail change color with each game.

![Switching between three games, each with its own accent color](docs/animations/game-color.webp)

Scroll down and the play bar slides up into a slim bar, the cards of the page come into view, and *Top* brings you back.

![Scrolling down a game page and back up](docs/animations/game-page.webp)

| **Library home** | **Downloads** |
| --- | --- |
| ![Library home with a Continue playing banner](docs/screenshots/library-home.jpg) | ![Downloads page with the current download as a hero card](docs/screenshots/downloads.jpg) |
| A large *Continue playing* banner with the game you played last, and What's New as rounded cards. | The current download as a hero card, the queue as cards, and *Smallest first* to queue every update by size. |

**Store game page.** The trailer fills the stage, the purchase panel sits beside it and wears the game's color. Game information and a media strip with a full-window viewer follow below.

![Store game page](docs/screenshots/store-game.jpg)

The trailer keeps playing behind the purchase panel. Scroll on to the media strip, open a screenshot in the full-window viewer, and the page glides back to the stage.

![Scrolling the store page, opening the media viewer and returning to the trailer](docs/animations/store-page.webp)

| **Store front** | **Lumen settings** |
| --- | --- |
| ![Store front](docs/screenshots/store-front.jpg) | ![Accent color and trailer autoplay](docs/screenshots/settings.jpg) |
| The front page carousel in Lumen colors, with a wider hover box that shows the game's art and all its tags. | The palette button opens Lumen's own page: accent presets, your own color, and the trailer switch. |

## What it themes

| Area | What changes |
| --- | --- |
| **Library page** | The game's trailer behind the logo (art as poster until it runs), a larger play bar, *More* and *Top* buttons, activity and achievements as rounded cards. |
| **Library home** | *Continue playing* banner with art, logo, playtime and Play, What's New as cards. |
| **Downloads** | Hero card for the current download, queue as cards, *Smallest first*. |
| **Store** | Cinematic game pages, the game's color on prices and buttons, one card per purchase option, a media viewer. The front page carousel and the hover box. |
| **Friends list** | A dark header, a quiet tab row, plain group titles with hairlines and rounded hover rows. |
| **Sign-in and startup** | A calm account chooser with round avatars and a Lumen startup screen while Steam starts: a star constellation with a greeting, or a quiet mark. |
| **Header** | One row: the Lumen logo (it opens the Steam menu), back and forward, Store, Library, Community and profile, a game search in the middle, bell and avatar on the right. Optionally the tabs move into a slim **sidebar**. |
| **Bottom bar** | Three round buttons in the bottom right corner: Add a Game, Downloads (a progress pill while downloading) and Friends & Chat. |
| **Everything else** | Menus, dialogs, inputs and buttons in one style. |

Custom profile backgrounds stay visible and discount badges keep their meaning.

## Install

1. Install [Millennium](https://steambrew.app).
2. Download the latest `Lumen.zip` from the [releases](https://github.com/Jakobhyn/Lumen/releases) and extract it to `Steam/millennium/themes/Lumen`, or clone the repository there:

   ```powershell
   cd "C:\Program Files (x86)\Steam\millennium\themes"
   git clone https://github.com/Jakobhyn/Lumen
   ```
3. In Steam open Millennium → Themes, choose **Lumen** and restart Steam.

After an update, restart Steam once: Millennium reads `skin.json` only at the start.

## Settings

The palette button in the header (or in the left rail) opens **Lumen's own page**: accent presets, your own color picked from a field or typed as hex, and a switch for trailer autoplay. Changes apply right away and are saved through Millennium. Everything else is in Millennium → Themes → Lumen.

| Tab | Setting | Options |
|---|---|---|
| Colors | Accent | Game (default), Windows, Sky, Violet, Mint, Amber, Rose, Custom |
| Window | Layout | Classic (default), Sidebar |
| Window | Bottom bar | Floating (default), Classic |
| Window | Startup screen | Constellation (default): stars trace the mark over a greeting and your library numbers, Quiet: a mark and one line, Off |
| Window | Trailer autoplay | On (default), Off: the picture stays still and a round button starts the trailer |
| Library | Library page | Cinematic (default), Classic |
| Library | Library trailer | On (default), Off |
| Library | Continue banner | On (default), Off |
| Store | Store trailer | Cinematic (default), Still, Classic |

Lumen's own texts follow Steam's language: English and German, other languages get English.

## Layout

| Path | What it styles |
|---|---|
| `skin.json` | Millennium manifest: patches and settings |
| `tokens.css` | Shared design tokens (colors, fonts, radii) |
| `root-colors.css` | Colors editable in the Millennium settings |
| `signin.css` | The "Sign in to Steam" window: account chooser and sign-in form |
| `client.css` | Client windows: frame, library, downloads, menus, friends |
| `webkit.css` | Store and community pages |
| `shared/dash.js` | Tiny DASH player for Steam's trailers, used by store and library |
| `store/` | Cinematic store page (hero, facts row, media strip, viewer) and store browsing (front page carousel, game hover box) |
| `js/library-trailer.js` | Store trailer behind the library game page |
| `js/library-activity.js` | Puts each activity entry's date on its card |
| `js/achievement-hover.js` | Achievement details beside the pointer instead of over it |
| `js/downloads-sort.js` | "Smallest first" on the downloads page: queue every scheduled update, smallest download first |
| `js/startup.js` | Calm loading screen while the Steam window starts |
| `js/library-home.js` | "Continue playing" banner on the library home |
| `js/library-more.js` | "More" (down to the content) and "Top" (back up) on the game page |
| `js/header-search.js` | The search field in the compact header |
| `options/` | Files switched on by the settings |
| `tools/` | Dev helpers that talk to Steam over CEF remote debugging |

## Development

Open `index.html` for the local design preview. It uses the example records in `preview/data.js`. Millennium loads the actual theme through `skin.json` and uses Steam account data and game media.

Create an empty file `Steam/.cef-enable-remote-debugging` and restart Steam; the client then
listens on `http://127.0.0.1:8080`. Steam removes the file again on the next start.

```sh
node tools/cdp.js list                                # list Steam windows
node tools/cdp.js shot "^Steam$" main.png             # screenshot a window
sh tools/push.sh "^Steam$" client.css                 # live-inject CSS without restarting
```

## Checks, tests and CI

```sh
npm ci          # dev tooling only; the theme itself has no dependencies
npm run ci      # everything CI runs: check, lint, test
```

- `npm run check` (`tools/check.js`): `skin.json` parses, every file it references exists,
  CSS `url()`s resolve, scripts pass `node --check`, and `root-colors.css` holds only opaque
  `#rrggbb` values. It also flags option rules that the base CSS silently overrides:
  Millennium injects the settings' `options/*.css` before `client.css`, so an option rule
  with the same selector as a base rule needs to be more specific to take effect.
- `npm run lint`: ESLint for the scripts, Stylelint for the CSS.
- `npm test`: Node's test runner with jsdom: the store hero on a trimmed store page
  (bundles vs. the game's own price, facts row, media strip and viewer, Classic mode, fallbacks), the header search, and the checks.

Every pull request must pass **Validate**, **Lint**, **Test** and **CodeQL** before it can be
merged into `main`; dependency review, secret scanning and Dependabot run alongside.

To release, bump `version` in `skin.json`, merge, then push a matching tag:

```sh
git tag v0.2.0
git push origin v0.2.0
```

The Release workflow attaches `Lumen.zip` (without `tools/`) to a new GitHub release.

## License

[MIT](LICENSE)
