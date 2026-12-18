// Lumen: a calm loading screen while the Steam window starts.
// Steam builds its main window in steps (frame, header, game list, page),
// which flickers through half-drawn states. If this script runs before the
// library is there, it covers the window with a Lumen status and releases
// the window as soon as the client is ready.
(() => {
    if (window.__lumenStartup) return;
    window.__lumenStartup = true;

    // Steam creates the main window hidden while you are still signing in,
    // so the safety limit only counts while the window is visible.
    const MAX_VISIBLE_MS = 20000;
    // A start on another page (store, community) has no library page; the
    // header standing for a moment is enough then.
    const HEADER_GRACE_MS = 2500;

    const hasHeader = () => !!document.querySelector(".ContentFrame .TopBar, .TopBar");
    const hasLibrary = () => !!document.querySelector(".AppDetailsMain");

    // Already drawn (the theme was loaded into a running Steam): nothing to cover.
    if (hasHeader() && hasLibrary()) return;

    const language = new URLSearchParams(location.search).get("LANGUAGE");
    const german = language === "german" || document.documentElement.lang === "de";
    const locale = german ? "de" : "en";
    const words = german
        ? { starting: "Steam wird gestartet.", morning: "Guten Morgen", day: "Guten Tag", evening: "Guten Abend", night: "Gute Nacht", games: "Spiele", friends: "Freunde online" }
        : { starting: "Steam is starting.", morning: "Good morning", day: "Good afternoon", evening: "Good evening", night: "Good night", games: "games", friends: "friends online" };

    // Option CSS sets --lumen-startup; anything but "quiet" is the constellation.
    const startupMode = () => getComputedStyle(document.documentElement).getPropertyValue("--lumen-startup").trim() === "quiet" ? "quiet" : "constellation";

    const shared = () => window.opener || window;
    const read = fn => { try { return fn(); } catch { return undefined; } };

    function greeting(hour) {
        if (hour >= 5 && hour < 12) return words.morning;
        if (hour >= 12 && hour < 18) return words.day;
        if (hour >= 18 && hour < 22) return words.evening;
        return words.night;
    }

    // Name, game count and friends online come from the shared Steam context;
    // they may not be there yet while Steam starts, so each part is optional.
    function greetingLine() {
        const name = read(() => shared().friendStore?.m_FriendsUIFriendStore?.self?.display_name);
        const hello = greeting(new Date().getHours());
        return name ? `${hello}, ${name}` : hello;
    }

    function statsLine() {
        const s = shared();
        const apps = read(() => s.collectionStore?.allAppsCollection?.allApps || s.appStore?.allApps) || [];
        const games = [...apps].filter(a => a.app_type === 1 && a.visible_in_game_list !== false).length;
        const online = read(() => s.friendStore?.m_FriendsUIFriendStore?.online_friends?.length) || 0;
        const parts = [];
        if (games > 0) parts.push(`${games.toLocaleString(locale)} ${words.games}`);
        if (online > 0) parts.push(`${online.toLocaleString(locale)} ${words.friends}`);
        return parts.join(" \u00b7 ");
    }

    const mode = startupMode();
    const splash = document.createElement("div");
    splash.className = `lumen-startup lumen-startup--${mode}`;
    splash.setAttribute("role", "status");
    let statsTimer = 0;
    if (mode === "quiet") {
        const label = document.createElement("span");
        label.textContent = words.starting;
        const mark = document.createElement("span");
        mark.className = "lumen-startup__mark";
        mark.setAttribute("aria-hidden", "true");
        splash.append(mark, label);
    } else {
        const skyEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        skyEl.setAttribute("class", "lumen-startup__sky");
        skyEl.setAttribute("aria-hidden", "true");
        const hello = document.createElement("p");
        hello.className = "lumen-startup__greeting";
        const stats = document.createElement("p");
        stats.className = "lumen-startup__stats";
        const refresh = () => { hello.textContent = greetingLine(); stats.textContent = statsLine(); };
        refresh();
        statsTimer = setInterval(refresh, 500);
        splash.append(skyEl, hello, stats);
    }
    (document.body || document.documentElement).append(splash);
    window.__lumenStartupShown = true;

    let done = false, headerTimer = 0, maxTimer = 0;

    function finish() {
        if (done) return;
        done = true;
        observer.disconnect();
        clearTimeout(headerTimer);
        clearTimeout(maxTimer);
        clearInterval(statsTimer);
        document.removeEventListener("visibilitychange", startMaxTimer);
        splash.classList.add("is-done");
        // Remove after the fade (and anyway, in case transitions don't run).
        splash.addEventListener("transitionend", () => splash.remove(), { once: true });
        setTimeout(() => splash.remove(), 800);
    }

    function check() {
        if (hasHeader() && hasLibrary()) return finish();
        if (hasHeader() && !headerTimer) headerTimer = setTimeout(finish, HEADER_GRACE_MS);
    }

    function startMaxTimer() {
        if (maxTimer || document.visibilityState !== "visible") return;
        maxTimer = setTimeout(finish, MAX_VISIBLE_MS);
    }

    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener("visibilitychange", startMaxTimer);
    startMaxTimer();
    check();
})();
