// Lumen: with "Friends panel: Right side" the friends list lives in the main window, so Steam's own
// Friends List window (which Steam opens at startup) closes itself. It waits for the column to be
// mounted first (js/friends-dock.js sets the flag on Steam's shared context); if the column never
// comes, the window stays and nothing is lost.
(() => {
    if (window.__lumenFriendsDockHide) return;
    window.__lumenFriendsDockHide = true;

    // In a game's overlay (Shift+Tab) there is no column, so its friends list stays. Steam puts the
    // overlay's process id into the window's name: friendslist_uid25464; the desktop has uid0.
    if (/_uid[1-9]\d*$/.test(window.name)) return;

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
