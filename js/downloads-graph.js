// Use Steam's own sample coordinates, scale and time window. Leave its
// transparent hit targets in place for the per-sample tooltips.
(() => {
    if (window.__lumenGraph) return;
    window.__lumenGraph = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;
    const ns = "http://www.w3.org/2000/svg";
    let active, queued = false;

    function draw(svg) {
        const view = svg.getAttribute("viewBox")?.trim().split(/[ ,]+/).map(Number);
        if (view?.length !== 4 || !view.every(Number.isFinite)) return;
        const bottom = view[1] + view[3];
        const points = [];
        for (const group of svg.querySelectorAll(S(".GraphBarWrapper"))) {
            const hit = group.querySelector(S(".GraphBarEmpty"));
            const bar = group.querySelector(S(".GraphBarDownload"));
            const x = parseFloat(group.querySelector("line")?.getAttribute("x1") ?? hit?.getAttribute("x"));
            if (!Number.isFinite(x)) continue;
            const y = parseFloat(bar?.getAttribute("y"));
            const prev = points.at(-1);
            if (prev && x - prev[0] > 1.5) points.push([prev[0] + 1, bottom], [x - 1, bottom]);
            points.push([x, Number.isFinite(y) ? Math.min(bottom, Math.max(view[1], y)) : bottom]);
        }
        let layer = svg.querySelector(".lumen-network");
        if (!points.some(([, y]) => y < bottom)) {
            layer?.remove();
            return;
        }
        if (!layer) {
            layer = document.createElementNS(ns, "g");
            layer.setAttribute("class", "lumen-network");
            layer.setAttribute("pointer-events", "none");
            layer.setAttribute("aria-hidden", "true");
            layer.innerHTML = '<defs><linearGradient id="lumen-network-fill" x2="0" y2="1"><stop stop-opacity=".34"/><stop offset="1" stop-opacity=".02"/></linearGradient></defs><path fill="url(#lumen-network-fill)"/><path fill="none" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
            svg.prepend(layer);
        }
        if (points.length === 1) points.unshift([points[0][0] - 1, bottom]);
        const line = "M" + points.join("L");
        const area = line + "L" + points.at(-1)[0] + "," + bottom + "L" + points[0][0] + "," + bottom + "Z";
        const paths = layer.querySelectorAll("path");
        if (paths[0].getAttribute("d") !== area) paths[0].setAttribute("d", area);
        if (paths[1].getAttribute("d") !== line) paths[1].setAttribute("d", line);
    }

    const samples = new MutationObserver(schedule);
    function schedule() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            const svg = document.querySelector(S(".DownloadsPage .DiskGraph svg"));
            if (active !== svg) {
                samples.disconnect();
                active = svg;
                if (svg) samples.observe(svg, { subtree: true, childList: true, attributes: true,
                    attributeFilter: ["x", "x1", "y", "viewBox", "class"] });
            }
            if (svg) draw(svg);
        });
    }
    new MutationObserver(() => {
        if (!active?.isConnected) schedule();
    }).observe(document.body, { childList: true, subtree: true });
    schedule();
})();
