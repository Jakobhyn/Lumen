// Lumen: position native library previews and achievement details.
// Steam opens an achievement's details card on top of the achievement, so it
// covers the pointer and the entry you are looking at. This keeps the card
// to the right of the pointer (or to its left near the window's edge), and
// it follows the pointer while you move along the entry.
(() => {
    if (window.__lumenAchievementHover) return;
    window.__lumenAchievementHover = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    const GAP = 18;     // between pointer and card
    const MARGIN = 8;   // to the window's edges
    let x = 0, y = 0, overAchievement = false, queued = false;
    let cover = null;
    const outgoing = new WeakMap();

    // Older Steam CEF reports shelf coordinates before CSS zoom. Compare
    // rendered and layout widths so newer engines don't scale twice.
    function placePreview(box) {
        // Steam keeps the previous preview alive briefly after mouseover.
        // Only reuse it once Steam writes the new game's coordinates.
        if (outgoing.has(box)) {
            if (outgoing.get(box) !== cover && box.style.getPropertyPriority("left") === "important") return;
            box.style.removeProperty("visibility");
            box.removeAttribute("data-lumen-preview-out");
            outgoing.delete(box);
        }
        const shelf = cover.closest(".lumen-shelves > .Focusable[data-id]");
        if (!shelf) return;
        const zoom = parseFloat(getComputedStyle(shelf).zoom) || 1;
        if (zoom === 1) return;
        const rect = cover.getBoundingClientRect();
        const scale = Math.abs(rect.width - cover.offsetWidth) < 1 ? zoom : 1;
        const { width, height } = box.getBoundingClientRect();
        const origin = box.offsetParent?.getBoundingClientRect();
        const limit = Math.min(window.innerWidth, shelf.getBoundingClientRect().right * scale);
        let left = rect.right * scale + MARGIN;
        if (left + width > limit) left = rect.left * scale - width - MARGIN;
        const top = (rect.top + rect.height / 2) * scale - height / 2;
        set(box, "left", Math.round(Math.max(MARGIN, left) - (origin?.left || 0)) + "px");
        set(box, "top", Math.round(Math.max(MARGIN, Math.min(top, window.innerHeight - height - MARGIN)) - (origin?.top || 0)) + "px");
    }

    // Only touch the style when it differs, so our own change does not wake
    // the observer below again.
    function set(box, prop, value) {
        if (box.style.getPropertyValue(prop) === value && box.style.getPropertyPriority(prop) === "important") return;
        box.style.setProperty(prop, value, "important");
    }

    function place() {
        queued = false;
        if (!overAchievement && !cover?.isConnected) return;
        for (const box of document.querySelectorAll(S(".HoverPosition"))) {
            if (cover?.isConnected && box.querySelector(S(".AppPortraitHover"))) {
                placePreview(box);
                continue;
            }
            if (!overAchievement) continue;
            if (!box.querySelector(S(".AppDetailsHover"))) continue;
            const { width, height } = box.getBoundingClientRect();
            const origin = box.offsetParent?.getBoundingClientRect();
            const maxLeft = window.innerWidth - MARGIN - width;
            const maxTop = window.innerHeight - MARGIN - height;
            let left = x + GAP, top = y - height / 2;
            if (left > maxLeft) left = x - GAP - width;
            if (left < MARGIN) {
                // Neither side fits in a narrow window. Clear the pointer vertically.
                left = Math.min(maxLeft, x - width / 2);
                top = y + GAP <= maxTop ? y + GAP : y - GAP - height;
            }
            set(box, "left", Math.round(Math.max(MARGIN, left) - (origin?.left || 0)) + "px");
            set(box, "top", Math.round(Math.max(MARGIN, Math.min(top, maxTop)) - (origin?.top || 0)) + "px");
        }
    }

    const schedule = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(place);
    };

    function coverAt(target) {
        // The lifted cover and its date share one stationary hit area.
        const tile = target?.closest?.(S(".HoversEnabled"));
        return tile?.querySelector(S(":scope > .LibraryItemBox")) ??
            target?.closest?.(S(".LibraryItemBox")) ?? null;
    }

    function changeCover(next) {
        if (next === cover) return;
        if (cover) {
            for (const box of document.querySelectorAll(S(".HoverPosition"))) {
                if (outgoing.has(box) || !box.querySelector(S(".AppPortraitHover"))) continue;
                outgoing.set(box, cover);
                box.setAttribute("data-lumen-preview-out", "");
                set(box, "visibility", "hidden");
            }
        }
        cover = next;
        if (next) schedule();
    }

    document.addEventListener("mouseover", e => changeCover(coverAt(e.target)), true);
    // Don't wait for another mouseover: the pointer may leave Steam entirely.
    document.addEventListener("mouseout", e => {
        if (cover) changeCover(coverAt(e.relatedTarget));
    }, true);
    window.addEventListener("blur", () => changeCover(null));

    document.addEventListener("mousemove", e => {
        x = e.clientX;
        y = e.clientY;
        // Steam's generated class names do not contain the word Achievement.
        overAchievement = !!e.target.closest?.(S(".PrimaryAchievement, .AchievementHoverContainer, .AchievementRow, .AchievementRemainder, .RecentAchievement, [class*='Achievement']"));
        schedule();
    }, { capture: true, passive: true });

    // Steam builds the card after the pointer stops, then reuses it and sets
    // its own position on it each time; move it whenever that happens.
    new MutationObserver(records => {
        // Correct Steam's inline position before the first painted frame.
        if ((cover || overAchievement) && records.some(r =>
            (r.attributeName === "style" && r.target.matches(S(".HoverPosition"))) ||
            (r.addedNodes.length && [...r.addedNodes].some(n => n.nodeType === 1 &&
                (n.matches(S(".AppPortraitHover")) || n.querySelector(S(".AppPortraitHover"))))))) {
            place();
        } else {
            schedule();
        }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
})();
