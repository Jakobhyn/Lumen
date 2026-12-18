// Lumen: Steam's own class names for theme scripts.
// Steam's client now ships only minified class names (Ts7QPz3pNsA-) and
// Millennium translates the names in theme CSS. A script's querySelector gets
// no such help, so this turns ".AppDetailsMain" into
// ":is(.AppDetailsMain, .Ts7QPz3pNsA-)" from Millennium's class map. Without
// the map (older Steam, tests) the selector is left as it is.
//
//   document.querySelector(LumenSel(".AppDetailsMain .PlayBar"))
(() => {
    if (window.__lumenNames) return;
    window.__lumenNames = true;

    const map = () => (window.opener || window).MILLENNIUM_API?.classMap;

    window.LumenSel = selector => {
        const names = map();
        if (!names) return selector;
        return selector.replace(/\.([A-Za-z][\w-]*)/g, (all, name) => {
            const hashed = Object.hasOwn(names, name) ? names[name] : null;
            return hashed ? `:is(.${name},.${CSS.escape(hashed)})` : all;
        });
    };
})();
