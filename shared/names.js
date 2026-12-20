// Lumen: Steam's own class names for theme scripts.
// Steam's client ships only minified class names (Ts7QPz3pNsA-). Millennium
// translates the names in theme CSS and in the strings of theme scripts; this
// covers selectors put together at run time and tools/doctor.js. It turns
// ".AppDetailsMain" into ":is(.AppDetailsMain,.Ts7QPz3pNsA-)" from
// Millennium's class table. Without the table (older Steam, tests) the
// selector is left as it is.
//
//   document.querySelector(LumenSel(".AppDetailsMain .PlayBar"))
(() => {
    if (window.__lumenNames) return;
    window.__lumenNames = true;

    const known = new Map();   // name → its classes, once the table is there

    // A name stands for one class per module that uses it: classMapList has
    // them all, classMap only one of them.
    function classesOf(name) {
        const { classMapList, classMap } = (window.opener || window).MILLENNIUM_API || {};
        const maps = classMapList || (classMap ? [classMap] : []);
        if (!maps.length) return [];
        let found = known.get(name);
        if (!found) {
            found = [...new Set(maps.map(m => Object.hasOwn(m, name) ? m[name] : null).filter(c => c && c !== name))];
            known.set(name, found);
        }
        return found;
    }

    window.LumenSel = selector => selector.replace(/\.([A-Za-z][\w-]*)/g, (all, name) => {
        const classes = classesOf(name);
        return classes.length ? `:is(.${name},${classes.map(c => "." + CSS.escape(c)).join(",")})` : all;
    });
})();
