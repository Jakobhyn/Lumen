// The views the doctor visits. `ready` says that the view is really there and
// not a login redirect, an age gate or an error page. `{app}` is filled in:
// a game from the library for the client, a public one for the web.
const PUBLIC_APP = 4000;   // has reviews, a workshop, a community hub and market items

const has = selector => `!!document.querySelector(LumenSel(${JSON.stringify(selector)}))`;
const clientAt = path => `(window.opener || window).MainWindowBrowserManager?.m_lastLocation?.pathname === ${JSON.stringify(path)}`;
const webAt = prefix => `location.pathname.startsWith(${JSON.stringify(prefix)})`;

module.exports = [
    {
        name: "library-home", path: "/library/home",
        ready: `${clientAt("/library/home")} && ${has('[role="list"], [data-id]')}`,
        anchors: {
            "news list tagged": has(".lumen-news"),
            "shelves tagged": has(".lumen-shelves"),
            "friends panel": has("#lumen-friends-dock"),
            "header menu": `document.querySelectorAll(LumenSel(".SuperNavMenu .MenuButton")).length >= 2`,
        },
    },
    {
        name: "library-game", path: "/library/app/{app}",
        ready: `${clientAt("/library/app/{app}")} && ${has(".AppDetailsMain .PlayBar")}`,
        // the activity feed renders only as far as the page is scrolled
        prepare: `(async () => {
            for (let i = 0; i < 4; i++) {
                const days = document.querySelectorAll(LumenSel(".AppDetailsMain .AppActivityDay"));
                days[days.length - 1]?.scrollIntoView();
                await new Promise(done => setTimeout(done, 1000));
            }
        })()`,
    },
    { name: "library-downloads", path: "/library/downloads", ready: clientAt("/library/downloads") },
    {
        // in the window only while open, and only with the sidebar
        name: "library-start", path: "/library/home", ready: clientAt("/library/home"),
        prepare: `(async () => {
            window.LumenStart?.open();
            await new Promise(done => setTimeout(done, 1500));
        })()`,
        anchors: { "start page": has(".lumen-start .lumen-home__stage") },
    },
    {
        name: "store-front", url: "https://store.steampowered.com/",
        ready: `location.pathname === "/" && ${has(".home_page_body_ctn, .home_page_content")}`,
    },
    {
        name: "store-app", url: `https://store.steampowered.com/app/${PUBLIC_APP}/`,
        // the reviews come a few seconds after the page
        ready: `${webAt(`/app/${PUBLIC_APP}`)} && ${has("#appHubAppName")} && ${has('#app_reviews_hash [data-featuretarget="appreviews"] [role="list"]')}`,
        anchors: { "store hero": has(".lumen-hero") },
    },
    { name: "search", url: "https://store.steampowered.com/search/", ready: has("#search_resultsRows") },
    { name: "charts", url: "https://store.steampowered.com/charts/", ready: `${webAt("/charts")} && ${has("#StoreTemplate table, #StoreTemplate [role=navigation]")}` },
    { name: "wishlist", url: "https://store.steampowered.com/wishlist/", ready: `${webAt("/wishlist")} && ${has("#StoreTemplate")}` },
    { name: "cart", url: "https://store.steampowered.com/cart/", ready: `${webAt("/cart")} && ${has("#StoreTemplate, #page_root, .page_content")}` },
    { name: "community-hub", url: `https://steamcommunity.com/app/${PUBLIC_APP}`, ready: `${webAt(`/app/${PUBLIC_APP}`)} && ${has(".apphub_AppName, #AppHubContent, .apphub_background")}` },
    { name: "workshop", url: `https://steamcommunity.com/app/${PUBLIC_APP}/workshop/`, ready: `${webAt(`/app/${PUBLIC_APP}/workshop`)} && ${has("#CommunityTemplate, .workshopBrowseItems, .workshopItem, .apphub_AppName")}` },
    { name: "market", url: "https://steamcommunity.com/market/", ready: `${webAt("/market")} && ${has("#CommunityTemplate, #mainContents, .market_listing_row")}` },
];
