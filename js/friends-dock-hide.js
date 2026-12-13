// Lumen: with "Friends panel: Right side" the friends list lives in the main window, so Steam's own
// Friends List window (which Steam opens at startup) closes itself. It waits for the column to be
// mounted first (js/friends-dock.js sets the flag on Steam's shared context); if the column never
// comes, the window stays and nothing is lost.
(() => {
    if (window.__lumenFriendsDockHide) return;
    window.__lumenFriendsDockHide = true;

    // The option's CSS sets --lumen-dock-w only when the setting is Right side.
    if (!getComputedStyle(document.documentElement).getPropertyValue("--lumen-dock-w").trim()) return;

    const timeout = window.__lumenFriendsDockHideTimeout || 30000;
    const start = performance.now();
    (function wait() {
        const shared = window.opener;
        if (shared && shared.__lumenFriendsDockMounted) return window.close();
        if (performance.now() - start < timeout) setTimeout(wait, 100);
    })();
})();
