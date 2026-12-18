// Lumen: cinematic store page.
// The muted trailer fills the stage behind the game and its purchase panel.
// Steam ships trailers only as
// DASH/HLS streams; shared/dash.js (window.LumenDash) plays them.
(() => {
    if (window.__lumenHero) return;
    window.__lumenHero = true;

    const root = document.documentElement;
    const giveUp = () => root.classList.add("lumen-hero-off");
    const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const preview = root.hasAttribute("data-lumen-preview");
    const scrollMode = () => reduced() ? "instant" : "smooth";

    // Trailer autoplay: Off sets --lumen-autoplay and the trailer waits for the
    // button. Only a choice that differs from that default is remembered:
    // "1" paused, "0" playing.
    const PAUSED_KEY = "lumen.trailerPaused";
    const stillByDefault = () => getComputedStyle(root).getPropertyValue("--lumen-autoplay").trim() === "off";
    const trailerPaused = () => {
        let stored = null;
        try { stored = localStorage.getItem(PAUSED_KEY); } catch { /* storage off */ }
        return stored === "1" ? true : stored === "0" ? false : stillByDefault();
    };
    const setTrailerPaused = on => {
        try {
            if (on === stillByDefault()) localStorage.removeItem(PAUSED_KEY);
            else localStorage.setItem(PAUSED_KEY, on ? "1" : "0");
        } catch { /* storage off */ }
    };

    // ---- hero ----

    const text = sel => document.querySelector(sel)?.textContent.trim() || "";
    const el = (tag, cls, html) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html != null) e.innerHTML = html;
        return e;
    };

    // Steam fits its tag row to the width on every window resize. The cinematic
    // page hides that row, where measuring is at its slowest: folding the
    // friends column froze the page for about a second.
    function skipHiddenTagFitting() {
        const fit = window.AdjustVisibleAppTags;
        if (typeof fit !== "function") return;
        window.AdjustVisibleAppTags = row => {
            if (row?.[0]?.getClientRects().length) fit(row);
        };
    }

    function build() {
        if (getComputedStyle(root).getPropertyValue("--lumen-hero").trim() === "classic") return giveUp();
        const page = document.querySelector(".game_page_background.game");
        const carousel = document.querySelector(".gamehighlight_desktopcarousel");
        const top = document.querySelector(".page_top_area");
        if (!page || !carousel || !top) return giveUp();

        let media;
        try { media = JSON.parse(carousel.dataset.props); } catch { return giveUp(); }
        if (!media || typeof media !== "object") return giveUp();
        const appid = (/\/app\/(\d+)/.exec(location.pathname) || [])[1];
        const name = media.appName || text("#appHubAppName");
        if (!name) return giveUp();
        const trailer = (media.trailers || []).find(t => t.featured) || (media.trailers || [])[0];
        const still = media.screenshots?.[0]?.full;

        const hero = el("section", "lumen-hero");
        const backdrop = el("div", "lumen-hero__backdrop");
        if (trailer?.poster || still) backdrop.style.backgroundImage = `url("${still || trailer.poster}")`;
        const video = el("video", "lumen-hero__video");
        Object.assign(video, { muted: true, loop: true, playsInline: true, autoplay: true });
        backdrop.append(video, el("div", "lumen-hero__shade"));

        const stage = el("div", "lumen-hero__stage");
        stage.append(backdrop);
        const body = el("aside", "lumen-hero__panel");

        // Free games can have a Play block before a paid bundle, with no cart ID.
        const playSelector = `a[href="steam://run/${appid}"], a[href="steam://install/${appid}"]`;
        const librarySelector = '.btn_addtocart :is([onclick*="AddFreeLicense("], a[href^="javascript:AddFreeLicense("])';
        const purchaseBlocks = [...document.querySelectorAll("#game_area_purchase .game_area_purchase_game")]
            .filter(block => !block.closest(".demo_above_purchase, .dynamic_bundle_description"));
        const free = purchaseBlocks.find(block => block.querySelector(playSelector))
            || purchaseBlocks.find(block => block.querySelector(librarySelector));
        const buy = free || document.querySelector("[id^='game_area_purchase_section_add_to_cart_']:not(.demo_above_purchase)")
            || document.querySelector(".game_area_purchase_game_wrapper:not(.dynamic_bundle_description) .game_area_purchase_game");
        const inBuy = sel => buy?.querySelector(sel)?.textContent.trim() || "";

        // The running deal stays separate from the Steam review summary.
        const badges = el("div", "lumen-hero__badges");
        const pct = inBuy(".discount_pct");
        const countdown = inBuy(".game_purchase_discount_countdown");
        if (pct) badges.append(el("span", "lumen-chip lumen-chip--deal", `<b>${pct}</b>${countdown ? " " + countdown.replace(/^[^!]*!\s*/, "") : ""}`));

        // Logo: the library logo if the game has one, else the name in big type.
        const title = el("h1", "lumen-hero__title");
        title.textContent = name;
        if (appid) {
            const logo = new Image();
            logo.className = "lumen-hero__logo";
            logo.alt = name;
            logo.onload = () => title.replaceChildren(logo);
            logo.src = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/logo.png`;
        }

        const desc = el("p", "lumen-hero__desc");
        desc.textContent = text(".game_description_snippet");

        const price = el("div", "lumen-hero__price");
        const final = buy?.querySelector(".discount_final_price, .game_purchase_price")?.textContent.trim();
        const original = buy?.querySelector(".discount_original_price")?.textContent.trim();
        if (final) price.innerHTML = `<span class="lumen-hero__final">${final}</span>${original ? `<s>${original}</s>` : ""}${pct ? `<span class="lumen-chip lumen-chip--deal">${pct}</span>` : ""}`;

        const actions = el("div", "lumen-hero__actions");
        const nativeActions = free
            ? [free.querySelector(playSelector), free.querySelector(librarySelector)]
            : [buy?.querySelector(".btn_addtocart a, .btn_addtocart .btn_green_steamui, a.btn_green_steamui")];
        for (const action of nativeActions.filter(Boolean)) {
            const b = el("button", actions.childElementCount ? "lumen-btn" : "lumen-btn lumen-btn--accent");
            b.type = "button";
            b.textContent = action.textContent.trim();
            b.onclick = () => action.click();
            actions.append(b);
        }
        const more = el("div", "lumen-hero__more");
        const heart = buildWishlist();
        if (heart) more.append(heart);
        const mediaSection = buildMedia(media, video);
        if (mediaSection) {
            const mediaBtn = el("button", "lumen-btn", `${icon(PLAY)}<span>${mediaLabel}</span>`);
            mediaBtn.type = "button";
            mediaBtn.onclick = () => mediaSection.scrollIntoView({ behavior: scrollMode(), block: "start" });
            more.append(mediaBtn);
        }
        if (more.childElementCount) actions.append(more);

        const box = el("div", "lumen-hero__box");
        const context = el("div", "lumen-hero__context");
        const purchase = el("div", "lumen-hero__purchase");
        if (badges.childElementCount) context.append(badges);
        const reviews = buildReviews();
        if (reviews) context.append(reviews.block);
        if (desc.textContent) context.append(desc);
        if (price.childElementCount) purchase.append(price);
        if (actions.childElementCount) purchase.append(actions);
        box.append(context);
        if (purchase.childElementCount) box.append(purchase);
        body.append(title, box);
        hero.append(stage, body);

        top.before(hero, buildFacts());
        if (mediaSection) top.before(mediaSection);
        root.classList.add("lumen-hero-on");
        skipHiddenTagFitting();

        // With the Game accent the page wears the game's own color.
        const art = still || trailer?.poster;
        const lib = window.LumenGameColor;
        if (appid && lib?.enabled()) lib.forApp(appid, art).then(color => lib.apply(color));

        // Only spend bandwidth on the video when the trailer is actually wanted.
        const manifest = trailer?.dashManifests?.find(u => u.includes("h264"));
        if (manifest && !reduced() && getComputedStyle(root).getPropertyValue("--lumen-hero-video").trim() !== "off") {
            video.addEventListener("playing", () => hero.classList.add("is-playing"), { once: true });
            // Trailer autoplay: Off leaves the picture still until the button is pressed.
            let wanted = !trailerPaused();
            let started = false;
            const begin = () => {
                if (started) return;
                started = true;
                // The background loop keeps only the trailer's opening minute in memory.
                window.LumenDash?.play(video, manifest, { seconds: 60 })?.catch(e => console.warn("[Lumen] trailer:", e));
            };
            const toggle = el("button", "lumen-hero__toggle");
            toggle.type = "button";
            const label = () => {
                const [pause, play] = trailerLabels;
                toggle.setAttribute("aria-pressed", String(!wanted));
                toggle.setAttribute("aria-label", wanted ? pause : play);
                toggle.title = wanted ? pause : play;
                toggle.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="${wanted ? "M4.5 3h2.25v10H4.5zM9.25 3h2.25v10H9.25z" : "M5 2.8v10.4L13.2 8z"}"/></svg>`;
            };
            // Pause when scrolled away or the window is hidden, resume when back.
            let inView = true;
            const sync = () => {
                if (wanted) begin();
                return wanted && inView && !document.hidden && !document.querySelector(".lumen-viewer") ? video.play().catch(() => {}) : video.pause();
            };
            toggle.addEventListener("click", () => { wanted = !wanted; setTrailerPaused(!wanted); label(); sync(); });
            label();
            stage.append(toggle);
            new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(hero);
            document.addEventListener("visibilitychange", sync);
            sync();
        }
        return reviews?.close;
    }

    // ---- Steam review summary ----

    function jumpToReviews(target) {
        const focusTarget = target.querySelector(".user_reviews_header") || target;
        if (!focusTarget.hasAttribute("tabindex")) {
            focusTarget.tabIndex = -1;
            focusTarget.addEventListener("blur", () => focusTarget.removeAttribute("tabindex"), { once: true });
        }
        focusTarget.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: scrollMode(), block: "start" });
    }

    function reviewPeriods(source) {
        const rows = [...source.querySelectorAll(".user_reviews_summary_row")].flatMap(row => {
            const rating = row.querySelector(".game_review_summary")?.textContent.trim();
            if (!rating) return [];
            const subtitle = row.querySelector(".subtitle");
            const count = row.querySelector(".responsive_hidden")?.textContent.trim().replace(/^\((.*)\)$/, "$1");
            // Steam's explanation may carry markup. Keep the localized text.
            const tooltip = new DOMParser().parseFromString(row.dataset.tooltipHtml || "", "text/html").body.textContent.trim();
            const detail = tooltip || row.querySelector(".responsive_reviewdesc")?.textContent.trim().replace(/^-\s*/, "");
            return [{ rating, label: subtitle?.textContent.trim().replace(/:\s*$/, ""), count, detail, all: subtitle?.classList.contains("all") }];
        });
        const all = rows.find(row => row.all) || rows.at(-1);
        return all ? [all, ...rows.filter(row => row !== all).slice(0, 1)] : [];
    }

    function buildReviews() {
        const source = document.getElementById("userReviews");
        if (!source) return null;
        const block = el("div", "lumen-review");
        const action = el("button", "lumen-review__action");
        const details = el("button", "lumen-review__details");
        const panel = el("div", "lumen-review__panel");
        panel.id = "lumen-review-periods";
        const title = el("h2", "lumen-review__heading");
        title.textContent = reviewLabels[0];
        details.textContent = reviewLabels[1];
        details.setAttribute("aria-label", `${reviewLabels[0]}: ${reviewLabels[1]}`);
        details.setAttribute("aria-controls", panel.id);
        details.setAttribute("aria-expanded", "false");
        action.type = details.type = "button";
        panel.setAttribute("aria-hidden", "true");
        block.append(action, details, panel);

        const reviewTarget = () => document.getElementById("app_reviews_hash")
            || document.querySelector("#reviews_filter_options, .user_reviews_header");
        const updateAction = () => {
            const target = reviewTarget();
            if (target) action.removeAttribute("aria-disabled");
            else action.setAttribute("aria-disabled", "true");
            return target;
        };
        let pinned = false;
        let hasDetails = false;
        const setOpen = open => {
            open = open && hasDetails;
            panel.setAttribute("aria-hidden", String(!open));
            details.setAttribute("aria-expanded", String(open));
            if (open) {
                document.addEventListener("keydown", onEscape);
                document.addEventListener("pointerdown", onOutsidePress);
            } else {
                document.removeEventListener("keydown", onEscape);
                document.removeEventListener("pointerdown", onOutsidePress);
            }
        };
        const close = () => { pinned = false; setOpen(false); };
        function onEscape(event) {
            if (event.key !== "Escape" || event.defaultPrevented) return;
            close();
        }
        function onOutsidePress(event) {
            if (!block.contains(event.target)) close();
        }
        action.onclick = () => {
            const target = updateAction();
            if (!target) return;
            close();
            jumpToReviews(target);
        };
        action.onfocus = () => {
            updateAction();
            if (action.matches(":focus-visible")) setOpen(true);
        };
        details.onclick = () => {
            pinned = !pinned;
            setOpen(pinned);
        };
        block.addEventListener("pointerenter", event => {
            updateAction();
            if (event.pointerType === "mouse") setOpen(true);
        });
        block.addEventListener("pointerleave", () => {
            if (!pinned && !action.matches(":focus-visible")) close();
        });
        block.addEventListener("focusout", event => {
            if (!block.contains(event.relatedTarget)) close();
        });

        function render() {
            const periods = reviewPeriods(source);
            block.hidden = !periods.length;
            action.textContent = periods[0]?.rating || "";
            updateAction();
            hasDetails = periods.length > 1 || periods.some(row => row.label || row.count || row.detail);
            details.hidden = !hasDetails;
            if (hasDetails) action.setAttribute("aria-describedby", panel.id);
            else {
                action.removeAttribute("aria-describedby");
                close();
            }
            panel.replaceChildren(title);
            for (const row of periods) {
                const line = el("div", "lumen-review__period");
                const label = el("span", "lumen-review__label");
                label.textContent = row.label || "";
                const rating = el("span", "lumen-review__rating");
                rating.textContent = row.rating;
                line.append(label, rating);
                if (row.count) {
                    const count = el("span", "lumen-review__count");
                    count.textContent = row.count;
                    line.append(count);
                }
                if (row.detail) {
                    const detail = el("p", "lumen-review__explanation");
                    detail.textContent = row.detail;
                    line.append(detail);
                }
                panel.append(line);
            }
        }
        render();
        new MutationObserver(render).observe(source, {
            childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-tooltip-html"],
        });
        return { block, close };
    }

    // ---- wishlist heart ----
    // Steam fills in the wishlist state after the page has loaded and swaps
    // between two areas: "Add to your wishlist" and "On Wishlist". The heart
    // follows whichever is shown and runs that area's own action.

    // Steam's links carry their action as `javascript:AddToWishlist( 123, 'a', ... )`,
    // which a scripted click does not run; call the store's function instead.
    const WISHLIST_CALLS = new Set(["AddToWishlist", "RemoveFromWishlist"]);
    function runWishlistLink(link) {
        const call = /^javascript:\s*(\w+)\s*\((.*)\)\s*;?\s*$/s.exec(link?.getAttribute("href") || "");
        if (!call || !WISHLIST_CALLS.has(call[1]) || typeof window[call[1]] !== "function") return false;
        const args = [...call[2].matchAll(/'([^']*)'|"([^"]*)"|(-?\d+)/g)].map(m => m[3] != null ? +m[3] : m[1] ?? m[2]);
        window[call[1]](...args);
        return true;
    }

    function buildWishlist() {
        const add = document.getElementById("add_to_wishlist_area");
        const on = document.getElementById("add_to_wishlist_area_success");
        if (!add && !on) return null;
        const heart = el("button", "lumen-btn lumen-wish", '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13.6S1.8 9.9 1.8 5.6A3.2 3.2 0 0 1 8 4.3a3.2 3.2 0 0 1 6.2 1.3c0 4.3-6.2 8-6.2 8z"/></svg><span class="lumen-wish__label"></span>');
        heart.type = "button";
        const shown = e => !!e && e.style.display !== "none" && getComputedStyle(e).display !== "none";
        const sync = () => {
            const isOn = shown(on) && !shown(add);
            heart.classList.toggle("is-on", isOn);
            heart.setAttribute("aria-pressed", String(isOn));
            heart.title = ((isOn ? on : add)?.querySelector("a")?.textContent || "").trim();
            heart.querySelector(".lumen-wish__label").textContent = wishLabel;
        };
        heart.onclick = () => {
            const link = heart.classList.contains("is-on")
                ? on.querySelector("a[href*='RemoveFromWishlist']")
                : add?.querySelector("a[href*='AddToWishlist']");
            if (!runWishlistLink(link)) link?.click();
        };
        const watch = new MutationObserver(sync);
        for (const area of [add, on]) if (area) watch.observe(area, { attributes: true, attributeFilter: ["style", "class"] });
        sync();
        return heart;
    }

    // ---- facts: release date, developer, publisher, tags, community hub ----
    // Steam's own glance block sits in the hidden right column; its labels
    // already come in the store's language.

    function buildFacts() {
        const facts = el("section", "lumen-facts");
        const heading = el("h2", "lumen-facts__title");
        heading.textContent = { german: "Spielinformationen", de: "Spielinformationen", french: "Informations du jeu", fr: "Informations du jeu", spanish: "Información del juego", es: "Información del juego" }[language] || "Game information";
        facts.append(heading);
        const list = el("dl", "lumen-facts__list");
        for (const row of document.querySelectorAll(".glance_ctn_responsive_left > .release_date, .glance_ctn_responsive_left > .dev_row")) {
            const label = row.querySelector(".subtitle")?.textContent.trim().replace(/:$/, "");
            const value = row.querySelector(".date, .summary");
            if (!label || !value?.textContent.trim()) continue;
            const item = el("div", "lumen-facts__item");
            const dd = el("dd");
            dd.append(...[...value.childNodes].map(n => n.cloneNode(true)));
            item.append(el("dt", null, ""), dd);
            item.firstChild.textContent = label;
            list.append(item);
        }

        const tags = el("div", "lumen-facts__tags");
        for (const tag of [...document.querySelectorAll(".glance_tags.popular_tags a.app_tag")].slice(0, 8)) {
            const a = el("a", "lumen-tag");
            a.href = tag.href;
            a.textContent = tag.textContent.trim();
            tags.append(a);
        }
        const addTag = document.querySelector(".glance_tags.popular_tags .app_tag.add_button");
        if (addTag && tags.childElementCount) {
            const b = el("button", "lumen-tag lumen-tag--add", "+");
            b.type = "button";
            b.onclick = () => addTag.click();
            tags.append(b);
        }

        facts.append(list, tags);
        const hub = document.querySelector(".apphub_OtherSiteInfo a");
        if (hub) {
            const a = el("a", "lumen-btn lumen-btn--subtle");
            a.href = hub.href;
            a.textContent = hub.textContent.trim();
            facts.append(a);
        }
        return facts;
    }

    // ---- media: a strip of trailers and screenshots, opened in a viewer ----

    const language = new URLSearchParams(location.search).get("l") || document.documentElement.lang;
    const reviewLabels = {
        de: ["Nutzerrezensionen", "Details"], german: ["Nutzerrezensionen", "Details"],
        fr: ["Évaluations des utilisateurs", "Détails"], french: ["Évaluations des utilisateurs", "Détails"],
        es: ["Reseñas de usuarios", "Detalles"], spanish: ["Reseñas de usuarios", "Detalles"],
    }[language.toLowerCase().split("-")[0]] || ["User reviews", "Details"];
    const wishLabel = { german: "Wunschliste", de: "Wunschliste", french: "Liste de souhaits", fr: "Liste de souhaits", spanish: "Deseados", es: "Deseados" }[language] || "Wishlist";
    const trailerLabels = ["de", "german"].includes(language.toLowerCase().split("-")[0]) ? ["Trailer anhalten", "Trailer abspielen"] : ["Pause trailer", "Play trailer"];
    const mediaLabel = { german: "Medien", de: "Medien", french: "Médias", fr: "Médias", spanish: "Multimedia", es: "Multimedia" }[language] || "Media";
    const icon = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
    const PREV = "M10 3.5L5.5 8l4.5 4.5", NEXT = "M6 3.5L10.5 8 6 12.5", CLOSE = "M4 4l8 8M12 4l-8 8", PLAY = "M5 3.5v9l7-4.5z";

    function buildMedia(media, heroVideo) {
        const items = [
            ...(media.trailers || []).map(t => ({ trailer: t, thumb: t.poster || t.thumbnail })),
            ...(media.screenshots || []).map(s => ({ still: s.full || s.standard, thumb: s.standard || s.thumbnail })),
        ].filter(i => i.thumb);

        if (!items.length) return null;
        const section = el("section", "lumen-media");
        const head = el("h2", "lumen-media__title", `<span></span><small>${items.length}</small>`);
        head.firstChild.textContent = mediaLabel;

        const rail = el("div", "lumen-media__rail");
        const track = el("div", "lumen-media__track");
        items.forEach((item, i) => {
            const tile = el("button", `lumen-media__item${item.trailer ? " is-trailer" : ""}`);
            tile.type = "button";
            const img = new Image();
            img.loading = "lazy";
            img.alt = "";
            img.src = item.thumb;
            tile.append(img);
            if (item.trailer) tile.append(el("span", "lumen-media__play"));
            tile.setAttribute("aria-label", `${mediaLabel} ${i + 1}`);
            tile.onclick = () => openViewer(items, i, heroVideo, tile);
            track.append(tile);
        });

        const nav = (cls, d, dir) => {
            const b = el("button", `lumen-media__nav ${cls}`, icon(d));
            b.type = "button";
            b.onclick = () => track.scrollBy({ left: dir * track.clientWidth, behavior: scrollMode() });
            b.setAttribute("aria-label", dir < 0 ? viewerLabels[0] : viewerLabels[1]);
            return b;
        };
        const prev = nav("is-prev", PREV, -1), next = nav("is-next", NEXT, 1);
        const sync = () => {
            prev.hidden = track.scrollLeft <= 1;
            next.hidden = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
        };
        track.addEventListener("scroll", sync, { passive: true });
        window.addEventListener("resize", sync);
        requestAnimationFrame(sync);

        rail.append(prev, track, next);
        section.append(head, rail);
        return section;
    }

    const viewerLabels = ["de", "german"].includes(language)
        ? ["Vorheriges Medium", "Nächstes Medium", "Schließen"] : ["Previous medium", "Next medium", "Close"];

    function openViewer(items, start, heroVideo, trigger) {
        document.querySelectorAll(".lumen-viewer video").forEach(v => window.LumenDash?.release(v));
        document.querySelector(".lumen-viewer")?.remove();
        heroVideo?.pause();
        const viewer = el("div", "lumen-viewer");
        viewer.setAttribute("role", "dialog");
        viewer.setAttribute("aria-modal", "true");
        viewer.setAttribute("aria-label", mediaLabel);
        const stage = el("div", "lumen-viewer__stage");
        const count = el("div", "lumen-viewer__count");
        count.setAttribute("aria-live", "polite");
        const button = (cls, d, onClick) => {
            const b = el("button", `lumen-viewer__btn ${cls}`, icon(d));
            b.type = "button";
            b.setAttribute("aria-label", viewerLabels[cls === "is-close" ? 2 : cls === "is-prev" ? 0 : 1]);
            b.onclick = e => { e.stopPropagation(); onClick(); };
            return b;
        };

        let index = start;
        const show = i => {
            index = (i + items.length) % items.length;
            const item = items[index];
            // A fresh element per item; the old trailer gives its buffers back at once.
            stage.querySelectorAll("video").forEach(v => window.LumenDash?.release(v));
            stage.replaceChildren();
            if (item.trailer) {
                const v = el("video", "lumen-viewer__media");
                Object.assign(v, { controls: true, playsInline: true, autoplay: true });
                v.poster = item.trailer.poster || "";
                stage.append(v);
                const manifest = item.trailer.dashManifests?.find(u => u.includes("h264"));
                if (manifest) window.LumenDash?.play(v, manifest, { audio: true, width: stage.clientWidth })?.catch(e => console.warn("[Lumen] viewer:", e));
            } else {
                const img = el("img", "lumen-viewer__media");
                img.alt = "";
                img.src = item.still;
                stage.append(img);
            }
            count.textContent = `${index + 1} / ${items.length}`;
        };

        const close = () => {
            stage.querySelectorAll("video").forEach(v => window.LumenDash?.release(v));
            viewer.remove();
            document.removeEventListener("keydown", onKey, true);
            trigger.focus({ preventScroll: true });
            const hero = document.querySelector(".lumen-hero");
            if (heroVideo?.classList.contains("lumen-hero__video") && hero?.classList.contains("is-playing") && hero.getBoundingClientRect().bottom > 0) heroVideo.play().catch(() => {});
        };
        const onKey = e => {
            if (e.key === "Escape") close();
            else if (e.key === "ArrowLeft") show(index - 1);
            else if (e.key === "ArrowRight") show(index + 1);
            else if (e.key === "Tab") {
                const controls = [...viewer.querySelectorAll("video[controls], button")];
                const position = controls.indexOf(document.activeElement);
                const next = position < 0 ? (e.shiftKey ? controls.length - 1 : 0)
                    : (position + (e.shiftKey ? -1 : 1) + controls.length) % controls.length;
                controls[next]?.focus();
            }
            else return;
            e.preventDefault();
            e.stopPropagation();
        };
        document.addEventListener("keydown", onKey, true);
        viewer.onclick = e => { if (e.target === viewer || e.target === stage) close(); };

        viewer.append(stage, count, button("is-close", CLOSE, close));
        if (items.length > 1) viewer.append(button("is-prev", PREV, () => show(index - 1)), button("is-next", NEXT, () => show(index + 1)));
        document.body.append(viewer);
        show(start);
        viewer.querySelector(".is-close").focus();
    }

    if (preview) window.renderLumenStoreHero = build;
    else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build, { once: true });
    else build();
})();
