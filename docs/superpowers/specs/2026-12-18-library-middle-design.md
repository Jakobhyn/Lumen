# Library home, middle area: "Magazin"

## Intent and why

The middle of the library home (What's New and My games) feels overwhelming:
every game is the same size, all 285 titles are in view at once, and the news
cards are small. The news are worth reading, but they are not shown well.
The area should be calmer and have a rhythm: one thing is big, the rest is quiet.

## Goals

- **News:** one large card, two small ones beside it (Steam's own cards, laid out anew).
- **Recently played:** a new shelf of large covers between News and All games.
- **All games:** Steam's grid stays, but smaller and quieter, so it reads as the archive.
- The page shows fewer things at the same time and has clear steps in size.

## Non-goals / anti-goals

- No rebuilt game grid: context menu, install, sorting and collections stay Steam's.
- No new data source for news; the cards Steam already renders are reused.
- Not a failure-mode: the page must not become busier than today, and the
  Lumen look (tokens, accent only for Play/primary actions) must hold.
- No look-alike of another theme; everything is Lumen's own code.

## Constraints

- Plain CSS and browser JS, no build step; tokens only (type, spacing, motion scales).
- Selectors: Steam's stable semantic classes, never the hashed ones.
- Option files load before base CSS: collisions are checked by `tools/check.js`.
- Scripts are IIFEs behind a `window.__lumen*` flag and re-mount through a
  rAF-throttled `MutationObserver`. Labels in English and German.
- `client.css` is where library-home CSS lives (blocks "What's New as cards", "shelf headers").

## Approaches considered

1. **CSS only on Steam's elements.** Least work, but Steam's news row is a
   carousel and the game grid is virtualized, so a different size per game is
   probably impossible. Rejected for the games, kept for the news (see 3).
2. **Everything built in JS.** Full freedom, but we would rebuild what Steam's
   grid does (menu, install, sort, collections) and keep data in sync. Rejected.
3. **Mix (chosen by the user).** News: Steam's cards re-laid by CSS grid, with
   a JS fallback if the carousel resists. Recently played: own shelf in JS.
   All games: Steam's grid, restyled.

## Decisions

- Shelf "Recently played" (`Zuletzt gespielt`): the last 5 played games, large
  covers, name and "ago" line beneath. Click opens the game page; hover shows
  Play. Data from `collectionStore`/`appStore` via `window.opener`, like the
  existing cover row (`coverRow` in `js/library-home.js`).
- **The recent row on the start page goes away** (the user's decision): the
  shelf lives in the library, the start page keeps greeting, stats, friends
  and downloads. `Continue playing` stays.
- News layout: first card spans two thirds, the next two stack in the last third.

## Left to the builder

- First step is a short spike on the live client (`tools/cdp.js`, `tools/push.sh`):
  can Steam's news row take a grid without breaking its paging arrows? Decide
  CSS-only vs JS fallback from the result.
- Where exactly the shelf is mounted between News and My games, and how it
  survives Steam's re-renders.
- How much smaller "All games" gets (cover size, gap) and whether the date
  badges on covers are toned down.
- Tests (jsdom) for the shelf; fixtures as trimmed real markup.
- Workflow: own branch from `main` and own PR (the current branch,
  `feat/rail-add-game`, has other uncommitted work and is not the base).

## Findings (live spike, 2026-12-18)

Measured on the running Steam client (library home, window `^Steam$`).

- **The library home has no semantic class names in this Steam build.**
  `.UpdatesContainer`, `.PartnerEventRowCapsule`, `.ShowcaseHeader`,
  `.EventRowCarousel` match nothing; everything is hashed (`xxx-` suffix).
  Stable hooks that do exist: `role="list"` / `role="listitem"`, `.Panel`,
  `.Focusable`, `data-id` on shelf wrappers, `img` sources. The old
  `UpdatesContainer`/`PartnerEventRowCapsule` rules in `client.css` and the
  "no sidebar" inline mount in `js/library-home.js` are dead on this build
  (not part of this change, to be raised with the user).
- **News:** a `div[role=list][aria-label="What's New"]` (label is localized) is a
  flex row of `.Panel[role=listitem]` cards (18 children, 5 visible). A CSS
  grid on it works (two columns, first card spanning two rows, cards 4+
  hidden). Its ancestor chain has a fixed 300px high clipping box, and each
  card has a fixed 278x156 picture, so both must be overridden.
- **Games:** the shelves sit in one container whose children are
  `.Focusable[data-id]` blocks; "My games" is one of them. The
  "Add shelf" row is a sibling above that container.

**Decision.** The script tags the structure and CSS targets the tags:
`js/library-home.js` adds `lumen-news` to the news list (the `role=list` whose
items are `.Panel[role=listitem]` cards with a `clan` picture, found without
using the localized label) and `lumen-shelves` to the parent of the
`.Focusable[data-id]` blocks; the new shelf is inserted as the first child of
`lumen-shelves`. CSS uses `.lumen-news`, `.lumen-shelves` and structural
selectors for what lies inside a card.
