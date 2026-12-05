# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Two audiences:**
  - The author, who uses Lumen every day in their own Steam.
  - Other Steam users who install it through Millennium (published as `Lumen.zip` on each release).
- **Consequence:** decisions must hold up for libraries, languages, screen sizes and settings other than the author's own.
- **Situation:** people open Steam to find a game, start it, see what friends play, manage downloads and browse or buy in the store. They spend most time in the library and on game pages, and a smaller share in the store.

## Product Purpose

Lumen is a theme for the Steam desktop client, loaded by Millennium.

- **What it changes:** how Steam looks and feels.
  - It replaces Steam's dated, boxy look with a calm, unified one that feels made by one hand.
  - It turns game pages into cinematic pages that let the game itself lead.
- **Success:** Steam feels like one coherent, premium product across the main window, the library, the store, friends and dialogs, while everything Steam can do still works the way people expect.

## Positioning

- **Game pages:** cinematic, built in Lumen's own code (trailer stage, play bar, facts, media viewer).
- **Game colour:** with the Game accent, each game's page takes its main colour from that game's own art.
- **The rest of Steam** is restyled to match, not rebuilt.

Lumen is described in its own terms. It is not "a version of" another design system or Steam theme, and it does not copy their code.

## Operating Context

- **Where it runs:** inside Steam's Chromium-based client (CEF): the main window, the Friends list and chat, menus, dialogs, the sign-in window, notifications, and the store and community pages shown in Steam.
- **How it is delivered:** Millennium injects the CSS and JS per window or page. Settings live in Millennium, and Lumen also shows them on its own settings page.
- **Steam's code:** Steam's React UI re-renders and replaces nodes, and Steam updates change its markup without notice.

## Capabilities and Constraints

- **Steam stays Steam (confirmed):**
  - Every Steam function and flow keeps working.
  - Lumen changes appearance and feel, not what Steam can do.
- **Smooth and light (confirmed):**
  - No noticeable stutter or load, including with background trailers, blur and glass.
  - Performance is a design constraint, not an afterthought.
- **Technical facts from the repository:**
  - The theme is plain CSS and browser JS with no build step.
  - Selectors target Steam's stable semantic classes and page structure, never hashed class names.
  - Option files load before the base CSS.
  - `skin.json` is re-read only when Steam restarts.
  - Root colours must be opaque `#rrggbb`.
  - CI (`tools/check.js`, lint, tests) enforces the type, spacing and motion scales and the option load-order rule.
- **Settings:** big interventions exist as Millennium conditions today, for example the library page, the store trailer, the startup screen and the bottom bar. Whether every future intervention must be switchable was not made a requirement.

## Brand Commitments

- **Name:** Lumen.
- **Voice:**
  - plain words and sentence case;
  - labels say what things do;
  - README, descriptions, code comments and PR texts describe the design in Lumen's own terms.
- **Approved direction:** `docs/superpowers/specs/2026-12-05-kino-still-redesign-design.md`.
  - The user approved this direction on 2026-12-05: keep the cinematic game page, and redo the rest so it feels unified and premium.
  - Visual detail lives there and in a future DESIGN.md, not here.

## Evidence on Hand

- **Exists:** the repository's README, release workflow and tests.
- **Does not exist:** user testimonials, download numbers, reviews or press. Future work must not invent any.

## Product Principles

1. **The game leads.** Where a page belongs to one game, the game's own art and colour carry it; Lumen recedes.
2. **One hand everywhere.** Every window and page speaks the same small visual language; nothing looks bolted on or generated.
3. **Steam stays Steam.** Restyle and rebuild presentation, never remove or reroute what people rely on.
4. **Light on the machine.** A beautiful effect that makes Steam feel slower is a failure.

## Accessibility & Inclusion

- **Languages:** Lumen's own labels follow Steam's language, in German and English, and fall back to English for other languages.
- **Keyboard:** everything Lumen adds can be reached and used by keyboard, with one visible focus ring.
- **Contrast:** text stays readable. Main buttons with a game colour keep at least 4.5:1 between button and label.
