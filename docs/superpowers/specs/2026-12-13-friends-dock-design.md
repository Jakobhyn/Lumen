# Friends dock (right column in the main window)

## Intent
Steam's friends list sits in a column on the right of the main window, in Lumen's look, instead of a separate window. Second step of the friends work (1 menu, 2 dock, 3 in-window chat). Right-click uses the flat menu from step 1.

## Goals
- A 320px column on the right, from under the header to the bottom, with Steam's own Friends & Chat tree inside: your status, search, groups, avatars, drag and drop, right-click.
- A setting "Friends panel": Right side (default) or Window (today's behavior).
- Open/closed is remembered. In the Sidebar layout the rail's Friends button toggles the column; in Classic layout the existing Friends button does.
- A click on a friend still opens Steam's own chat window (chat in the window is step 3).

## Non-goals
- Chat inside the window, resizing the column, unmounting the tree.

## Anti-goals
- A broken main window when Steam changes its internals: if the mount lookup fails, nothing is added and the Friends button keeps opening Steam's window.

## Constraints
- Steam's tree is mounted with its own mount function (found by shape in the webpack modules of `window.opener`, id and export name change per build) into a div Lumen owns, with `g_FriendsUIApp.m_FriendStore` and `m_ChatStore`; the call waits for `m_bReadyToRender`.
- The mount renames the window to "Friends List" (seen in the spike); the script puts "Steam" back so tools and patches that match the title keep working.
- Layout: `html.lumen-dock-on` shrinks the content frame, the bottom bar and the start page by the dock width; tokens and the 4px grid; option CSS loads before the base CSS, so selectors are doubled.
- `skin.json` change needs a Steam restart.

## Approaches
1. Lumen draws its own list from `friendStore`: full control of the look, but groups, search, drag and drop, presence and the menu would all be rebuilt. Rejected.
2. **Chosen: mount Steam's own tree** (the spike showed it renders and that Lumen's friends CSS already styles it). Fragile only at the lookup, which fails safe.
3. Embed Steam's friends window as an iframe: not possible, it is a native popup.

## Decisions by the user
- Etappe 2 go-ahead; right column; later chat in the window.

## Left to the builder
- Exact styling of the column, the toggle animation (none: the column simply appears), how to find the content elements to shrink.
