// Lumen: Steam keeps some menus ready (the ones under the logo and the header)
// and shows the same rows again without drawing them anew, so their fade from
// options/animations.css would play only the first time. It starts over each
// time the menu's window appears. A menu that is built on every opening needs
// nothing from this.
(() => {
    if (window.__lumenMenuMotion) return;
    window.__lumenMenuMotion = true;

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible") return;
        for (const animation of document.getAnimations()) {
            // play() rewinds an animation that has finished.
            if (animation.animationName === "lumen-menu-in") animation.play();
        }
    });
})();
