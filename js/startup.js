// Lumen: a calm loading screen while the Steam window starts.
// Steam builds its main window in steps (frame, header, game list, page),
// which flickers through half-drawn states. If this script runs before the
// library is there, it covers the window with a Lumen status and releases
// the window after the animation and the first page have settled.
(() => {
    if (window.__lumenStartup) return;
    window.__lumenStartup = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    // Steam creates the main window hidden while you are still signing in,
    // so the safety limit only counts while the window is visible.
    const MAX_VISIBLE_MS = 20000;
    const HEADER_GRACE_MS = 5000; // Store, community or unavailable library data
    const INTRO_MS = 3000;
    const SETTLE_MS = 800;

    const hasHeader = () => !!document.querySelector(".ContentFrame .TopBar, .TopBar");
    const hasLibrary = () => !!document.querySelector(S(".AppDetailsMain > *, .lumen-home > *"));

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

    // ---- The sky: stars and fine lines trace Lumen's mark ----

    const SVG = "http://www.w3.org/2000/svg";
    // The mark on its 24 grid: two shapes, each a closed outline.
    const MARK = [
        [[5, 4], [9, 4], [9, 15], [19, 15], [16, 20], [5, 20]],
        [[12, 4], [19, 4], [15, 11], [12, 11]],
    ];
    const SKY_W = 160, SKY_H = 100, SCALE = 4;

    function svgEl(name, attrs) {
        const e = document.createElementNS(SVG, name);
        for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
        return e;
    }

    function buildSky() {
        const sky = svgEl("svg", { class: "lumen-startup__sky", viewBox: `0 0 ${SKY_W} ${SKY_H}`, "aria-hidden": "true" });
        // The mark's own 12,12 centre sits in the middle of the sky.
        const at = ([x, y]) => [SKY_W / 2 + (x - 12) * SCALE, SKY_H / 2 + (y - 12) * SCALE];
        let n = 0;
        const star = (x, y, r, mark) => {
            // Stars scatter away from the centre when the screen leaves.
            const dx = Math.round((x - SKY_W / 2) * 0.5), dy = Math.round((y - SKY_H / 2) * 0.5);
            sky.append(svgEl("circle", {
                class: `lumen-startup__star${mark ? " lumen-startup__star--mark" : ""}`,
                cx: x.toFixed(2), cy: y.toFixed(2), r: r.toFixed(2),
                style: `--i:${n++};--dx:${dx};--dy:${dy}`,
            }));
        };
        // The same sky at every start: a fixed-seed generator, no Math.random.
        let seed = 7;
        const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 44; i++) star(next() * SKY_W, next() * SKY_H, 0.3 + next() * 0.6, false);
        for (const shape of MARK) {
            const pts = shape.map(at);
            pts.forEach((p, i) => {
                const q = pts[(i + 1) % pts.length];
                sky.append(svgEl("path", { class: "lumen-startup__line", pathLength: "1", d: `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`, style: `--i:${n++}` }));
            });
        }
        for (const shape of MARK) shape.map(at).forEach(p => star(p[0], p[1], 1.4, true));
        return sky;
    }

    const mode = startupMode();
    const splash = document.createElement("div");
    splash.className = `lumen-startup lumen-startup--${mode}`;
    splash.setAttribute("role", "status");
    let skyEl;
    let refresh = () => {};
    let changedAt = 0;
    if (mode === "quiet") {
        const label = document.createElement("span");
        label.textContent = words.starting;
        const mark = document.createElement("span");
        mark.className = "lumen-startup__mark";
        mark.setAttribute("aria-hidden", "true");
        splash.append(mark, label);
    } else {
        skyEl = buildSky();
        // A hidden Steam window can still advance CSS animation timelines.
        // Keep the entire SVG out of layout until the first visible paint.
        skyEl.style.display = "none";
        const hello = document.createElement("p");
        hello.className = "lumen-startup__greeting";
        const stats = document.createElement("p");
        stats.className = "lumen-startup__stats";
        refresh = () => {
            const title = greetingLine(), counts = statsLine();
            if (hello.textContent === title && stats.textContent === counts) return;
            hello.textContent = title;
            stats.textContent = counts;
            changedAt = performance.now();
        };
        refresh();
        splash.append(skyEl, hello, stats);
    }
    (document.body || document.documentElement).append(splash);
    window.__lumenStartupShown = true;

    const animated = mode === "constellation" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visibleAt, headerAt, pageAt, timer;

    function finish() {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", visibility);
        splash.classList.add("is-done");
        splash.addEventListener("transitionend", () => splash.remove(), { once: true });
        setTimeout(() => splash.remove(), 800);
    }

    function check() {
        const now = performance.now();
        if (now - visibleAt >= MAX_VISIBLE_MS) return finish();
        refresh();
        headerAt = hasHeader() ? headerAt ?? now : undefined;
        pageAt = headerAt !== undefined && hasLibrary() ? pageAt ?? now : undefined;
        if (headerAt === undefined || (animated && now - visibleAt < INTRO_MS)) return;
        if (now - changedAt < SETTLE_MS) return;
        if (pageAt === undefined ? now - headerAt < HEADER_GRACE_MS : now - pageAt < SETTLE_MS) return;
        // A busy renderer may start the CSS animation late.
        if (animated && splash.getAnimations?.({ subtree: true }).some(a =>
            a.animationName?.startsWith("lumen-startup-") && a.playState === "running")) return;
        finish();
    }

    let frame;
    function begin() {
        if (document.visibilityState !== "visible") return;
        if (skyEl) skyEl.style.removeProperty("display");
        visibleAt = performance.now();
        headerAt = pageAt = undefined;
        timer = setInterval(check, 300);
        check();
    }

    function visibility() {
        clearInterval(timer);
        cancelAnimationFrame(frame);
        if (skyEl) skyEl.style.display = "none";
        if (document.visibilityState !== "visible") return;
        if (!animated) return begin();
        // Let Steam paint the window once before starting the constellation.
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(begin); });
    }

    document.addEventListener("visibilitychange", visibility);
    visibility();
})();
