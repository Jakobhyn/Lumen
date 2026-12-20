# Chat panel beside the friends column

Stage 3 of the friends work: with "Friends panel: Right side", a chat opens as a
floating panel at the bottom right, beside the column, instead of in Steam's own
undesigned window. The panel has minimize, pop-out and close.

## Approaches
- **Steam's single-window mode (picked).** Steam's friends tree can render chats
  itself (`SetFriendsListSingleWindowMode`). Our mounted tree then draws Steam's
  real chat; CSS floats that pane. A spike on 2026-12-20 showed it working.
- **Portal Steam's chat view into our own shell.** Needs wrapping the JSX runtime;
  far more fragile against Steam updates.
- **Restyle Steam's chat window only.** No floating panel.

## Behaviour
- `ShowAndOrActivateTabByID` on Steam's UIStore is wrapped: chats for the main
  window go into the panel. Restored on `pagehide`.
- A chat already in its own window, or a popped-out window that is open, keeps
  Steam's own behaviour.
- An incoming message opens the panel minimized; opening a chat unminimizes it.
- Single-window mode is on only while the panel has chats.
- Pop-out moves all tabs into one Steam chat window. Close closes all tabs.
- If Steam's internals are missing, nothing changes: chats open as before.
