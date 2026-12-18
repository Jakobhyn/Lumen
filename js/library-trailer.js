// Lumen: the store trailer behind a game's library page (Library trailer: On).
// Reads the game's trailers from the store API, picks the highlighted one and
// plays it muted over the hero art with shared/dash.js. The art stays as the
// poster until the video runs, and comes back if a game has no trailer.
// A round button pauses it; the pause is remembered for every game until
// the button plays it again. With Trailer autoplay: Off the art stays still
// and the same button starts the trailer instead.
(() => {
    if (window.__lumenLibraryTrailer) return;
    window.__lumenLibraryTrailer = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    const cache = new Map();
    const noTrailer = new Set();
    let shownFor = null;

    // ---- the pause button ----
    // Trailer autoplay: Off sets --lumen-autoplay, and every game starts still.
    // Only a choice that differs from that default is remembered: "1" paused,
    // "0" playing.
    const KEY = "lumen.trailerPaused";
    const stillByDefault = () => getComputedStyle(document.documentElement).getPropertyValue("--lumen-autoplay").trim() === "off";
    const paused = () => {
        let stored = null;
        try { stored = localStorage.getItem(KEY); } catch { /* storage off */ }
        return stored === "1" ? true : stored === "0" ? false : stillByDefault();
    };
    function setPaused(on) {
        try {
            if (on === stillByDefault()) localStorage.removeItem(KEY);
            else localStorage.setItem(KEY, on ? "1" : "0");
        } catch { /* storage off */ }
    }
    const language = new URLSearchParams(location.search).get("LANGUAGE");
    const LABELS = { german: ["Trailer anhalten", "Trailer abspielen"] };
    const [PAUSE, PLAY] = LABELS[language] || ["Pause trailer", "Play trailer"];
    const icon = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
    const PAUSE_ICON = icon("M4.5 3h2.25v10H4.5zM9.25 3h2.25v10H9.25z");
    const PLAY_ICON = icon("M5 2.8v10.4L13.2 8z");

    function label(button) {
        const p = paused();
        button.setAttribute("aria-pressed", String(p));
        button.setAttribute("aria-label", p ? PLAY : PAUSE);
        button.title = p ? PLAY : PAUSE;
        button.innerHTML = p ? PLAY_ICON : PAUSE_ICON;
    }

    // The button lives in the header's capsule, not in the picture itself:
    // the Classic header moves the picture with a transform, which would trap
    // the button under Steam's logo controls.
    const holder = header => header.closest(S(".TopCapsule")) ?? header;

    function toggleFor(header, manifest) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "lumen-trailer-toggle";
        button.addEventListener("click", () => {
            if (paused()) {
                setPaused(false);
                if (current?.isConnected) current.play().catch(() => {});
                else start(header, manifest);
            } else {
                setPaused(true);
                current?.pause();
            }
            label(button);
        });
        label(button);
        return button;
    }

    const appIdOf = img => (/\/(?:assets|apps|libraryhero)\/(\d+)\//.exec(img?.getAttribute("src") || "") || [])[1];

    async function trailerFor(appid) {
        if (!cache.has(appid)) {
            cache.set(appid, fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=movies`)
                .then(r => r.json())
                .then(j => {
                    const movies = j?.[appid]?.data?.movies || [];
                    const movie = movies.find(m => m.highlight) || movies[0];
                    return movie?.dash_h264 || null;
                })
                .catch(() => null));
        }
        return cache.get(appid);
    }

    const visible = new IntersectionObserver(entries => {
        for (const e of entries) {
            if (e.isIntersecting && !document.hidden && !paused()) e.target.play().catch(() => {});
            else e.target.pause();
        }
    });

    // A background loop only needs the trailer's opening minute in memory.
    const LOOP_SECONDS = 60;
    // Minimized or hidden for this long, the trailer is dropped to give its
    // memory back; it comes back when the window does.
    const RELEASE_AFTER = 30000;

    // The trailer on screen. Steam drops it with the header when it re-renders
    // or leaves the game page, and a detached video still holds its buffers.
    let current = null;

    function drop(video) {
        if (!video) return;
        if (video === current) current = null;
        visible.unobserve(video);
        window.LumenDash?.release(video);
        video.remove();
    }

    let releaseTimer = 0;
    document.addEventListener("visibilitychange", () => {
        clearTimeout(releaseTimer);
        const video = current;
        if (document.hidden) {
            video?.pause();
            releaseTimer = setTimeout(() => {
                if (!document.hidden) return;
                drop(current);
                shownFor = null;
            }, RELEASE_AFTER);
        } else if (video) {
            if (!paused()) video.play().catch(() => {});
        } else {
            update();
        }
    });

    let loading = null;

    async function show(header, appid) {
        shownFor = appid;
        loading = header;
        drop(current);
        // Steam may keep the header and swap only the picture: the button of
        // the game before must go now, not after the store answers.
        holder(header).querySelectorAll(".lumen-trailer-toggle").forEach(t => t.remove());
        const manifest = await trailerFor(appid);
        if (loading === header) loading = null;
        if (!manifest) noTrailer.add(appid);
        if (!manifest || shownFor !== appid || !header.isConnected || header.querySelector(".lumen-trailer")) return;

        holder(header).append(toggleFor(header, manifest));
        if (!paused()) start(header, manifest);
    }

    function start(header, manifest) {
        const video = document.createElement("video");
        video.className = "lumen-trailer";
        Object.assign(video, { muted: true, loop: true, playsInline: true, autoplay: true });
        video.addEventListener("playing", () => video.classList.add("is-playing"), { once: true });
        header.append(video);
        current = video;
        visible.observe(video);
        window.LumenDash?.play(video, manifest, { seconds: LOOP_SECONDS })?.catch(e => console.warn("[Lumen] library trailer:", e));
    }

    function update() {
        if (current && !current.isConnected) drop(current);
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const header = document.querySelector(S(".AppDetailsMain .HeaderBackgroundImage"));
        const appid = appIdOf(header?.querySelector(S(".ImgContainer img:not(.ImgBlur)")));
        if (!header || !appid) { shownFor = null; return; }
        if (appid === shownFor && noTrailer.has(appid)) return;
        // A new game, or Steam re-rendered the header and dropped what we added:
        // the video while it plays, the button while it is paused.
        const missing = paused() ? !holder(header).querySelector(".lumen-trailer-toggle") : !header.querySelector(".lumen-trailer");
        if (appid !== shownFor || (loading !== header && missing)) show(header, appid);
    }

    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; update(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    update();
})();
