# Friend right-click menu (flat, Lumen design)

## Intent
Right-clicking a friend (friends list, later the dock) shows a calm Lumen menu: a bar of quick actions on top, then flat rows with a glyph and a hint line. It replaces Steam's long list with the two submenus (Trading, Manage). First step of the friends dock (menu, dock, in-window chat).

## Goals
- Top bar of five blocks: Message, Voice, Profile, Favorite, Remove (Remove in red).
- Flat rows below: game section (Join, Launch as the only accent row, Watch, Game info, Store page, Community hub), then Nickname, Categorize, Notifications, Inventory, Trade offer, Block (red, last, after a divider).
- Hint lines under rows that need them; hover changes color only.
- German and English labels for everything the script adds.

## Non-goals
- No copy of other themes' code (Steam-Enhanced was studied only for how Steam's menu is structured).
- No dock, no in-window chat in this step.
- No change to other menus (game menu, jump list).

## Anti-goals
- A menu that stops working when Steam adds a row: unknown rows must stay visible and clickable.

## Constraints
- The menu is its own "Menu" window; Millennium already injects client.css there. A new patch entry in `skin.json` loads the script (needs a Steam restart).
- Rows are Steam's own elements, told apart by React key (`chat`, `voicechat`, `viewprofile`, `findgamestoplay`, `launchgame`, `watchgame`, ...), never by label, so clicks stay intact.
- Trading and Manage are submenus whose rows exist only on hover. Flattening means wrapping the menu component's render (Manage's submenu element becomes its rows; Trading's component becomes the rows its render makes), done once, undone on cleanup, with a fallback to the unmodified submenus if the patch fails.
- Tokens only: 4px grid, `--lumen-fs-*`, `--lumen-dur-fast`, focus ring; option/base CSS collision rule applies.

## Approaches
1. Bar plus Steam's submenus (robust, but no Favorite/Remove in the bar, not flat). Rejected: user wants the flat look.
2. **Chosen: flat menu by wrapping the menu render.** Matches the look the user picked; most fragile part is the render wrap.
3. Own menu drawn from scratch from the friend object: rejected, would re-implement actions Steam already has.

## Decisions by the user
- Flat layout with the top blocks and the hover look (confirmed from the reference screenshot).

## Left to the builder
- Exact icons (inline SVG in Lumen's icon style), exact hint wording, how the render wrap finds the friend-menu component (by shape, like the friends mount function, not by minified name), jsdom fixture from a real menu.
