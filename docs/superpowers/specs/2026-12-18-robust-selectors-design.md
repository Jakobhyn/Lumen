# Robust against Steam updates

## Intent and why

A Steam update must not silently break Lumen. A theme that restyles Steam this
deeply cannot be made unbreakable; the aim is to break less often, to notice
right away, and to fix things in one place.

## What is there today (measured 2026-12-18)

- **Client CSS** holds no generated class names. It uses readable names that
  Millennium translates, for every mapping a name has. It would still break
  silently if Steam dropped or renamed one of those names.
  (Corrected 2026-12-19: an earlier version said the library home news and
  showcase rules match nothing. That was measured with one mapping per name;
  they are live.)
- **Store and community CSS** hard-codes about 33 generated names in about 40
  rules (`store/wishlist.css`: 10 of its 11 rules). Every Steam web build can
  rename them.
- **Scripts** that reach into Steam: the friend menu (patches a React render),
  the friends dock (searches webpack modules), header search (clicks the second
  menu button).
- Steam ships only generated names. The readable ones exist only in
  Millennium's class map, inside a running client. Web pages have no map.

## Goals

1. `npm run doctor` says what stopped matching since the last good run.
2. Store and community styling rests on hooks that survive a Steam build.
3. CI rejects new generated class names.
4. Rules that can no longer match anything are gone.

## Non-goals and anti-goals

- No rewrite of the client CSS.
- No new looks: pages look as they did before.
- No hardening of the friend menu or friends dock internals; the doctor only
  reports when they stop working.
- Anti-goal: a doctor with so many false alarms that nobody reads it.

## Constraints

- Theme: plain CSS and browser JS, no build step. The doctor is dev tooling in
  `tools/`, so it is not part of the release zip.
- The doctor needs a running Steam with remote debugging, because the class map
  only exists there.
- The doctor drives the user's own Steam window from view to view and returns
  to where it was. It runs only when started by hand.
- Option load order, the token scales and `tools/check.js` rules still hold.

## Approaches

- **A. Doctor only.** Cheap and tells what broke, but breaks as often as today.
- **B. Doctor, plus harden the weak spots** (chosen): the doctor, stable hooks
  on web pages, a CI guard, dead rules removed.
- **C. Tag everything.** Scripts mark every Steam node with a `lumen-*` class
  and CSS targets only those. One place to fix, but it rewrites about 900
  selectors, makes all styling depend on JS and flashes unstyled. Not worth it.

## Design

### 1. Doctor (`tools/doctor.js`, `npm run doctor`)

- Takes every selector of the theme CSS, drops pseudo-elements and interaction
  states (`:hover`, `:focus`, …), translates names through the class map and
  queries it in the live views.
- Views: library home, one game page, downloads; store front, an app page,
  search, charts, wishlist, cart, community hub, workshop, market.
- Baseline `dev/doctor-baseline.json`: which selectors matched in the last
  good run, per view, and the Steam build. It is local and not committed,
  because it reflects one person's library and settings. A run reports what
  matched then and does not now. Selectors that never matched (menus, modals)
  are not alarms; `--unmatched` lists them.
- Script anchors: a short list of expressions per view that must be true (the
  friends panel is mounted, the header menu has its buttons, …).
- `npm run doctor -- --save` accepts the current state as the new baseline.
- A view that cannot be reached is reported as "not checked", never as fine.
  The same goes for a view seen with other Lumen settings than the baseline
  (added 2026-12-20: with the friends list undocked, dozens of rules read as
  broken otherwise).
- Added 2026-12-20: the start page has a view of its own, since it is in the
  window only while open; web views are shown, not just loaded, and every
  window is kept visible over the debug connection.

### 2. Web pages (`webkit.css`, `store/browse.css`, `store/wishlist.css`)

- For each group of rules with generated names, probe the live page and take
  the first hook that exists: id, `data-` attribute, role / `aria-` / `href` /
  form name, structure anchored on one of those, and only then a `lumen-*`
  class set by a small script (`store/anchors.js`).
- Old and new selector must match the same elements on the live page, so the
  page looks as before.
- A rule whose element cannot be found any more is removed, not guessed.
- A page that cannot be reached keeps its names, listed as exceptions.

### 3. CI guard (`tools/check.js`)

- Fails on a generated-looking class name in theme CSS or JS unless it is listed
  in `tools/generated-names.json`. The pattern (11 base64url characters and a
  trailing `-`, with a leading `_` when the first is `-` or a digit) matches all
  7101 generated names in today's class map and no readable one.
- The list starts with today's names and only shrinks: a listed name that is no
  longer used fails too.

### 4. Dead rules

- Candidates come from `npm run doctor -- --unmatched`. A rule is removed only
  after checking on the live view it was written for that its element is gone.
- Corrected 2026-12-19: the library home rules are not dead, and the start
  block in the Classic layout is not missing (`.UpdatesContainer` is found).
  Only selectors whose names exist nowhere in Steam's files, the class table
  or Lumen were removed.

## Delivery

Three pull requests, in this order, each with one area label:

1. Doctor and CI guard (`client`).
2. Stable hooks on web pages (`store`).
3. Dead rules (`client`).

## Left to the builder

The navigation calls for each view, the baseline format, and how to find
generated names in JS without tripping on comments.
