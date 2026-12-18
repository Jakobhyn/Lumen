# Startup screen "Constellation": design

## Intent and why

The first seconds after launching Steam set the impression of the whole theme.
Today Lumen shows a plain mark and one line ("Steam is starting."). A calmer,
more crafted opening, in Lumen's own look, makes the start feel finished.
Inspiration: another theme greets with a star pattern that traces its mark.
We take the idea only; every line of code, the mark and the artwork are Lumen's own.

## Goals

- Stars and fine lines trace Lumen's mark on the calm dark surface.
- Under it: a greeting that follows the time of day ("Good evening, <name>")
  and one line with game count and friends online.
- When the Library is ready the stars scatter and the screen fades out.
- Setting "Startup screen" gets three values: **Constellation** (new default),
  **Quiet** (today's mark and line), **Off**.

## Non-goals / anti-goals

- No companion plugin, no backend (Lua). All data comes from `window.opener`.
- No progress bar or fake loading steps; the stars do not follow load progress
  (possible later).
- Not a heavy effect: no canvas, no glow, no pulsing. It must not delay
  the Library: the screen leaves as soon as Steam is ready, never waits for the animation.

## Constraints

- Plain CSS, SVG and browser JS, no build step. Tokens only (`--lumen-accent`,
  `--lumen-dur-slow`, type and spacing scales); `tools/check.js` enforces this.
- Option files load before base CSS: Quiet/Constellation selectors need to be
  specific enough (doubled class) or live in `client.css`.
- `skin.json` changes apply on the next Steam restart.
- `prefers-reduced-motion`: the finished mark and text appear without animation.
- Labels follow Steam's language (English + German at least), like `startup.js` does now.
- Greeting, name, game count and friends count may be missing at start;
  the line shows only what is known and fills in later without jumping.

## Approaches

1. **Extend `js/startup.js` (chosen).** Keep one script, one overlay. The
   constellation is an inline SVG (points + lines) animated with CSS; JS only
   fills the text and ends the screen. Smallest change, reuses existing
   tests and the "Startup screen" setting.
2. Separate script and setting for the new screen. Two overlays to keep in
   step with the same ready-check; rejected as duplicate logic.
3. Canvas particle scene. Smoother scatter but heavier, harder to test in
   jsdom and against "calm"; rejected.

## Design

- `js/startup.js`: the overlay gets the mode from a CSS variable
  (`--lumen-startup`, set by option CSS, as other JS options do). Mode
  `quiet` keeps today's DOM; `constellation` adds the SVG and the
  greeting/stat lines. Ready-check and timers stay as they are.
- Greeting: reuse the time-of-day logic of `js/library-home.js`, moved to a
  small shared helper if both need it (decide in the plan). Name, game count
  (`collectionStore`) and friends online come from `window.opener`.
- Scatter: on finish the star points get a per-star offset (CSS variables) and
  fade with `--lumen-dur-slow`; the overlay fade follows.
- CSS: new `lumen-startup__*` rules next to the existing block in `client.css`.
- `skin.json`: "Startup screen" values Constellation / Quiet / Off;
  default Constellation. Condition defaults verified by `tools/check.js`.
- Tests (`test/startup.test.js`, jsdom): mode switch, greeting by hour, stats
  line with and without data, finish removes the overlay, reduced motion path.
- First step: a prototype page in `preview/` to judge the look in a
  browser before it goes into the client; then wire into Steam, check live
  via `tools/cdp.js` (not by reloading the main window).

## Left to the builder

- The exact constellation geometry (points and lines tracing the mark),
  star sizes and timing.
- Whether the greeting helper is shared or duplicated.
- Wording of the stats line in German and English.

## Workflow

Own branch off `main` and own PR (label `client`). The working tree currently
holds unrelated uncommitted changes; the branch must not take them along.
