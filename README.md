![Lumen, a calm dark theme for Steam: the client lit in the color of the game on screen](docs/banner.webp)

# Lumen

**A calm, dark theme for the Steam desktop client, built for [Millennium](https://steambrew.app).**

Quiet surfaces, soft rounded shapes and one accent color. The game is what carries the color: its trailer plays behind the logo on the library page and across the whole store page, and the accent follows the game's own art. Around it, Steam opens on a calm start page, navigation sits in a slim sidebar if you like, and your friends keep a column of their own.

[![Millennium theme](https://img.shields.io/badge/Millennium-theme-60cdff?style=flat-square&labelColor=1f1f1f)](https://steambrew.app)
[![Release](https://img.shields.io/github/v/release/Jakobhyn/Lumen?style=flat-square&labelColor=1f1f1f&color=60cdff)](https://github.com/Jakobhyn/Lumen/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Jakobhyn/Lumen/ci.yml?branch=main&style=flat-square&labelColor=1f1f1f&label=CI)](https://github.com/Jakobhyn/Lumen/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Jakobhyn/Lumen?style=flat-square&labelColor=1f1f1f&color=3a3a3a)](LICENSE)

## Highlights

- **Cinematic game pages.** In the library, the store trailer fills the first screen behind a large logo and a bigger play bar. In the store, it fills a full-width stage with the price and purchase controls beside it.
- **The game's color.** With the default *Game* accent, buttons, progress and selection take their color from the game you are looking at. Or pick a preset, or any color you type as hex.
- **A start that leads to playing.** A greeting over the game you played last, installed games ready to pick up and what is downloading. The library home reads like a magazine, with news and a shelf of recently played games.
- **Friends beside you.** Steam's friends list sits in a column on the right and folds down to just the pictures. Chats open as a panel beside it.
- **Calm everywhere else.** Neutral greys instead of Steam's blue tones, rounded cards, no scrollbars, the Windows system font and one set of buttons and menus. Nothing glows. Covers lift a little under the pointer and menus fade in, and one switch turns that off.
- **Yours to switch.** Trailers can stay still until you press play, the bottom bar can float, the tabs can move into a slim sidebar, the small animations can go. See [Settings](#settings).

## Screenshots

**Library page.** The game fills the first screen: logo, play bar with last played, playtime and achievements, and *More* to glide down to activity.

![Library game page of Elden Ring](docs/screenshots/library-game.jpg)

The store trailer plays, muted, behind the logo.

![The Elden Ring trailer playing on its library page](docs/animations/library-trailer.webp)

**In motion.** The accent follows the game. Click through your library and the play button, the selection and the rail change color with each game.

![Switching between three games, each with its own accent color](docs/animations/game-color.webp)

Scroll down and the play bar slides up into a slim bar, the cards of the page come into view, and *Top* brings you back.

![Scrolling down the Elden Ring page and back up](docs/animations/game-page.webp)

**Start page.** A greeting that follows the time of day sits over the game you played last. Below it, installed games ready to play and your downloads. With the sidebar it is a page of its own that Steam opens on.

![Start page with Elden Ring as the game to continue](docs/screenshots/start.jpg)

| **Library home** | **Downloads** |
| --- | --- |
| ![Library home with news and a shelf of recently played games](docs/screenshots/library-home.jpg) | ![Downloads page with the current download as a hero card](docs/screenshots/downloads.jpg) |
| News as a magazine, then your five last played games as large covers, each with its own Play. | The current download as a hero card with its activity curve, the queue as cards, and *Smallest first* to queue every update by size. |

**Store game page.** The trailer fills the stage, the purchase panel sits beside it and wears the game's color. Game information and a media strip with a full-window viewer follow below.

![Store page of Elden Ring](docs/screenshots/store-game.jpg)

On the store page the trailer fills the whole stage.

![The Elden Ring trailer playing across its store page](docs/animations/store-trailer.webp)

The trailer keeps playing behind the purchase panel. Scroll on to the media strip, open a screenshot in the full-window viewer, and the page glides back to the stage.

![Scrolling the store page, opening the media viewer and returning to the trailer](docs/animations/store-page.webp)

**Friends.** Your friends list lives in the frame on the right, with Steam's own groups, search and drag and drop. Fold it and only the pictures stay. A chat opens as a floating panel beside the column, with buttons to minimize it, give it its own window or close it. Right-click a friend for a flat menu with the quick actions on top.

| **Friends column and chat** | **Friend menu** |
| --- | --- |
| ![A chat panel beside the friends column, over a game page](docs/screenshots/friends.jpg) | ![Right-click menu of a friend](docs/screenshots/friend-menu.jpg) |

| **Store front** | **Lumen settings** |
| --- | --- |
| ![Store front](docs/screenshots/store-front.jpg) | ![Lumen's settings page: accent color, trailer autoplay and animations](docs/screenshots/settings.jpg) |
| The front page in Lumen colors. Pointing at a game opens a wider box with its art and all its tags. | The palette button opens Lumen's own page: accent presets, your own color, and switches for trailers and animations. |

**Startup.** While Steam starts, stars trace the Lumen mark over a greeting and your library numbers.

![Stars tracing the Lumen mark over a greeting, then scattering](docs/animations/startup.webp)

## What it themes

| Area | What changes |
| --- | --- |
| **Library page** | The game's trailer behind the logo (art as poster until it runs), a larger play bar, *More* and *Top* buttons, activity and achievements as rounded cards, achievement details beside the pointer. |
| **Start page** | Greeting and date, *Continue playing* with art, logo, playtime and Play, games ready to play and a downloads summary. In the Classic layout it sits above What's New. |
| **Library home** | News as a magazine and a shelf of recently played games. |
| **Downloads** | Hero card for the current download with an activity curve, queue as cards, *Smallest first*. |
| **Store** | Cinematic game pages, the game's color on prices and buttons, one card per purchase option, a media viewer. The front page carousel, the hover box, the wishlist and the Market. |
| **Community** | Partial support. The Community Activity homepage uses Lumen colors but keeps Steam’s original layout. |
| **Friends** | A column in the main window that folds to pictures, plain group titles, rounded hover rows, a flat right-click menu and chats in a floating panel. Steam's own friends window is themed too. |
| **Sign-in and startup** | A calm account chooser with round avatars and a Lumen startup screen while Steam starts: a star constellation with a greeting, or a quiet mark. |
| **Header** | One row: the Lumen logo (it opens the Steam menu), back and forward, Store, Library, Community and profile, a game search in the middle, bell and avatar on the right. Optionally the tabs move into a slim **sidebar**, with Start on top and Add a Game, Downloads, Friends and settings at its foot. |
| **Bottom bar** | Three round buttons in the bottom right corner: Add a Game, Downloads (a progress pill while downloading) and Friends & Chat. In the sidebar layout they move into the sidebar. |
| **In-game overlay** | Shift+Tab opens one bar at the bottom: the game's logo, clock, session and play time, Steam's toolbar, *Back to game* and *Exit game*. The floating windows wear Lumen's colors. |
| **Notifications** | Steam's toasts and the notifications menu in Lumen's card design. |
| **Everything else** | Menus, dialogs, inputs and buttons in one style. |

Custom profile backgrounds stay visible and discount badges keep their meaning.

## Install

1. Install [Millennium](https://steambrew.app).
2. Download **Lumen.zip** from the [v0.3.0 Public Beta](https://github.com/Jakobhyn/Lumen/releases/tag/v0.3.0) or choose a version from [all releases](https://github.com/Jakobhyn/Lumen/releases). Extract it directly into `Steam/millennium/themes/`. The archive already contains the Lumen folder. Check that the result is `Steam/millennium/themes/Lumen/skin.json`.

   Alternatively, clone the repository instead of extracting the ZIP.

   ```powershell
   cd "C:\Program Files (x86)\Steam\millennium\themes"
   git clone https://github.com/Jakobhyn/Lumen
   ```
3. Open Steam → Millennium → Themes. Enable JavaScript injection for the full experience, select **Lumen** and restart Steam. Trailers, dynamic colors, the friends dock and Lumen's settings page depend on JavaScript.

### Update or uninstall

- **Update from ZIP.** Exit Steam, move the previous Lumen folder outside the themes directory as a backup and extract the new ZIP as above. Start Steam again so Millennium reads the new manifest.
- **Update a Git clone.** Run `git pull --ff-only` in the Lumen directory and restart Steam.
- **Uninstall.** Switch back to the default theme in Millennium, exit Steam and remove only the Lumen folder. Save any local edits first.

### Planned improvements

The **Community Activity homepage** is still a work in progress. A [redesign that adapts to the Steam window](https://github.com/Jakobhyn/Lumen/issues/122) is planned for a future update. Library and Store stability take priority, so there’s no target date yet.

### Known issues

- A blue strip may flash briefly below the search bar when opening the [Store](https://github.com/Jakobhyn/Lumen/issues/118).
- Some [game headers](https://github.com/Jakobhyn/Lumen/issues/105) and [activity rows](https://github.com/Jakobhyn/Lumen/issues/106) still show parts of Steam's original styling.

[Report a problem](https://github.com/Jakobhyn/Lumen/issues) with your Lumen version, Steam build, layout and steps to reproduce it. Please hide personal details in screenshots.

## Settings

The palette button in the header (or in the sidebar) opens **Lumen's own page**: accent presets, your own color picked from a field or typed as hex, and switches for trailer autoplay and animations. Changes apply right away and are saved through Millennium. Everything else is in Millennium → Themes → Lumen.

| Tab | Setting | Options |
|---|---|---|
| Colors | Accent | Game (default), Windows, Sky, Violet, Mint, Amber, Rose, Custom |
| Window | Layout | Classic (default), Sidebar |
| Window | Friends panel | Right side (default), Window: Steam's own friends window |
| Window | Bottom bar | Floating (default), Classic |
| Window | Overlay | Bar (default): the in-game overlay as one bar with session and play time, Classic: Steam's layout |
| Window | Startup screen | Constellation (default): stars trace the mark over a greeting and your library numbers, Quiet: a mark and one line, Off |
| Window | Trailer autoplay | On (default), Off: the picture stays still and a round button starts the trailer |
| Window | Animations | On (default): covers and store capsules lift under the pointer and menus fade in (never while Windows reduces animations), Off |
| Library | Library page | Cinematic (default), Classic |
| Library | Library trailer | On (default), Off |
| Library | Continue banner | On (default): the start page and the recently played shelf, Off |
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
| `notifications.css` | Steam's notification toasts |
| `shared/dash.js` | Tiny DASH player for Steam's trailers, used by store and library |
| `shared/game-color.js` | Takes the accent color from a game's art |
| `shared/names.js` | Finds Steam's parts by stable names |
| `store/` | Cinematic store page (hero, facts row, media strip, viewer), store browsing (front page carousel, game hover box), wishlist, names for Steam's unnamed parts and recoloring of Steam's blue |
| `js/library-game.js` | Gives a game page, and the frame around it, the game's color |
| `js/library-trailer.js` | Store trailer behind the library game page |
| `js/library-more.js` | "More" (down to the content) and "Top" (back up) on the game page |
| `js/library-activity.js` | Puts each activity entry's date on its card |
| `js/achievement-hover.js` | Achievement details beside the pointer instead of over it |
| `js/library-home.js` | Start page with "Continue playing" and games ready to play, recently played shelf |
| `js/downloads-sort.js` | "Smallest first" on the downloads page: queue every scheduled update, smallest download first |
| `js/downloads-graph.js` | The activity curve of the current download |
| `js/friends-dock.js`, `js/friends-dock-hide.js` | Steam's friends list as a column in the main window |
| `js/friends-chat.js` | Chats as a floating panel beside the friends column |
| `js/friend-menu.js` | The flat right-click menu of a friend |
| `js/overlay.js` | Labels, session and play time in the in-game overlay, and the game's color there |
| `js/menu-motion.js` | Replays a menu's fade each time it opens |
| `js/side-rail.js` | The sidebar layout's navigation |
| `js/header-search.js` | The search field in the compact header |
| `js/lumen-settings.js` | Lumen's own settings page |
| `js/control-names.js` | Names and keyboard access for Steam's icon-only buttons |
| `js/startup.js` | Calm loading screen while the Steam window starts |
| `options/` | Files switched on by the settings |
| `tools/` | Dev helpers: talk to Steam over CEF remote debugging, checks, the Steam update doctor |

## Development

`preview/startup.html` shows the startup screen in a browser. Everything else is best seen in Steam itself, which Millennium loads through `skin.json`. The pictures in this README are captures of the theme, framed by `tools/readme-frames.js` with the templates in `docs/src/`.

Create an empty file `Steam/.cef-enable-remote-debugging` and restart Steam; the client then
listens on `http://127.0.0.1:8080`. Steam removes the file again on the next start.

```sh
node tools/cdp.js list                                # list Steam windows
node tools/cdp.js shot "^Steam$" main.png             # screenshot a window
sh tools/push.sh "^Steam$" client.css                 # live-inject CSS without restarting
npm run doctor                                        # after a Steam update: what stopped matching
```

## Checks, tests and CI

```sh
npm ci          # dev tooling only; the theme itself has no dependencies
npm run ci      # everything CI runs: check, lint, test
```

- `npm run check` (`tools/check.js`): `skin.json` parses, every file it references exists,
  CSS `url()`s resolve, scripts pass `node --check`, `root-colors.css` holds only opaque
  `#rrggbb` values, and theme CSS stays on the type, spacing and motion scales. It also flags
  option rules that the base CSS silently overrides: Millennium injects the settings'
  `options/*.css` before `client.css`, so an option rule with the same selector as a base rule
  needs to be more specific to take effect.
- `npm run lint`: ESLint for the scripts, Stylelint for the CSS.
- `npm test`: Node's test runner with jsdom: the scripts run against trimmed copies of Steam's
  markup, from the store hero and the library pages to the friends column and the settings page.

Every pull request must pass **Validate**, **Lint**, **Test**, **CodeQL** and **Dependency review**
before it can be merged into `main`; secret scanning and Dependabot run alongside.

To release, update the version in `skin.json`, `package.json` and `package-lock.json`, merge, then push a matching tag:

```sh
git tag v0.3.0
git push origin v0.3.0
```

The Release workflow attaches `Lumen.zip` (the theme without `tools/`, `test/`, `docs/` and the dev config) to a new GitHub release.

## License

[MIT](LICENSE)
