// Lumen: names for the pieces of Steam's web pages that have none.
// Large parts of the store, community and review pages are React blocks whose
// class names change with every Steam update, so they can only be found by what
// they hold: "a link with a picture in it". Written as :has() rules in the CSS,
// Chromium tests that again on every change anywhere on the page, about 30 ms
// each time. This script looks once, only when one of these areas changed, and
// writes the answer into data-lumen-is; the CSS then asks for [data-lumen-is~="row"].
(() => {
    if (window.__lumenMarks) return;
    window.__lumenMarks = true;

    const AREAS = {
        // the store's menu bar, its open menus and the search suggestions
        '[data-featuretarget="store-menu-v7"]': {
            row: "a:has(> div > img)",
            tile: "a:has(> img)",
            icon: "a:has(> span > svg)",
            more: "a:has(svg):not(:has(img, > span > svg))",
            text: "a:not(:has(img, svg))",
            pic: "a:has(img)",
            label: "a > div:last-child:has(> div:only-child)",
            tags: 'div:has(> a[href*="/tags/"])',
            badge: 'a[href*="personalcalendar"] div:has(> span)',
        },
        // charts, cart and wishlist
        "#StoreTemplate": {
            shell: 'div:has(> [role="navigation"] [role="search"])',
            links: 'div:has(> div > a[href*="/explore/new/"])',
            chart: 'div:has(> div > div > a[href$="/charts/"])',
            rank: 'tbody > tr:has(a[href*="/app/"])',
            license: 'div:has(> img + div a[href*="/subscriber_agreement"])',
            filter: 'div:has(> input + div > [popover="manual"])',
            wish: '[role="button"]:has(> a[href*="/app/"])',
        },
        // the review view of a game page
        "#app_reviews_hash": {
            summary: "div:has(> h2 + span)",
            score: "div:has(> div > .Focusable + span), div:has(> span + .Focusable > span)",
            filters: '[role="list"]:has(> [role="listitem"])',
            options: "div:has(> div:first-child + button)",
        },
        // the calendar on the front page
        ".personal_calendar_ctn": {
            rest: "a:not(:has(img))",
            new: "span:only-child:not(:has(*))",
        },
        // Workshop and Market
        "#CommunityTemplate": {
            bands: 'div:has(> div[aria-hidden="true"] + div[aria-hidden="true"])',
            hub: 'div:has(> div > a[href*="/app/"] > h1)',
            item: "div:has(> .aspectratio_square + div > div + .tool-tip-source)",
            market: 'div:has(> div > div > div > a[href$="/market/"] > h1)',
            "market-band": 'div:has(> div > div > a[href$="/market/"] > h1)',
            "market-title": 'a[href$="/market/"]:has(> h1)',
        },
    };
    const ANY = Object.keys(AREAS).join(", ");

    function mark(area, names) {
        const now = new Map();
        for (const [name, sel] of Object.entries(names)) {
            for (const el of area.querySelectorAll(sel)) now.set(el, now.has(el) ? `${now.get(el)} ${name}` : name);
        }
        for (const el of area.querySelectorAll("[data-lumen-is]")) if (!now.has(el)) el.removeAttribute("data-lumen-is");
        for (const [el, value] of now) if (el.getAttribute("data-lumen-is") !== value) el.setAttribute("data-lumen-is", value);
    }

    function run() {
        for (const [sel, names] of Object.entries(AREAS)) for (const area of document.querySelectorAll(sel)) mark(area, names);
    }

    const holdsArea = node => node.nodeType === 1 && (node.matches(ANY) || !!node.querySelector(ANY));
    const touches = r => !!r.target.closest?.(ANY) || [...r.addedNodes].some(holdsArea);

    // Not once per frame like the other scripts: this runs before the browser
    // paints and before recolor.js looks at the new blocks.
    function start() {
        run();
        new MutationObserver(records => { if (records.some(touches)) run(); }).observe(document.body, { childList: true, subtree: true });
    }

    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start, { once: true });
})();
