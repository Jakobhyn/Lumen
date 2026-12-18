# Start page: fewer blocks, more games

## Intent
The start page (`js/library-home.js`, section "lumen-home" in `client.css`) feels like a dashboard that repeats what Steam's window already shows. The user opens Steam mostly to continue playing or to look for a game to play. The page should serve exactly that, and look calm and pictorial.

## Goals
- Keep the cinematic hero (last played game: art, logo, greeting on it, Play, Game page).
- Keep "Recently played" as a row of covers.
- Add "Ready to play": a row of covers of installed games to pick from.
- Everything sits on one edge and one rhythm (24 px between blocks).

## Non-goals
- No new settings, no new data sources beyond `collectionStore`/`appStore`.
- No change to the hero's look, the hover cards or the sidebar.

## Anti-goals
- No block that repeats what is always visible elsewhere (friends dock, rail).
- No numbers that cannot be acted on.

## Approaches considered
- **A, hero + two cover rows (chosen).** Smallest change, reuses `coverRow`, keeps the hero the user likes.
- B, one row with a switch: calmest, but the second list is hidden behind a click.
- C, three games in the hero: fastest to resume, but largest rework and overlaps with the recent row.

## Design
1. **Remove** the friends card (`friendsCard`) and the stats strip (`statsStrip`, `libraryStats`, stat icons) with their CSS and slots.
2. **Hero:** unchanged in look. Its bottom padding (`bottom: 72px` for the strip's overlap) goes back to the normal value.
3. **Recently played:** unchanged (games 2 to 13 by last played).
4. **Ready to play (new):** `coverRow(t.ready, games, line, "ready")`. Games: installed, not in the hero or the recent row. Order: never played first, then longest ago. Line under the cover: "Not played yet" or the relative time ("a year ago"). Labels in English and German ("Ready to play" / "Bereit zum Spielen").
5. **Downloads:** shown only while something downloads or was updated recently; then as one slim card under the rows. Otherwise absent (no "Nothing downloading").
6. Hover cards on the covers stay.

## Constraints
- Plain CSS/JS, no build step; tokens from `tokens.css` only (type, 4 px spacing, motion).
- Tests in `test/library-home.test.js` are updated: remove friends and stats cases, add the ready row and the downloads-only-when-active case.
- Own branch and PR from `main` (the current branch is `fix/friends-dock-scrollbar`).

## Left to the builder / my calls (can be changed)
- "Ready to play" order and the cap of 13 games (as wide as the row allows).
- The greeting stays on the hero, as today.
- The untracked `library-activity.css` and `library-stats.css` in the repo are not touched.
