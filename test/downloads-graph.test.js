const { test } = require("node:test");
const assert = require("node:assert/strict");
const { page, load, tick } = require("./helpers");

function sample(x, y) {
    const bar = y === null ? "" : `<rect class="GraphBarDownload" y="${y}"/>`;
    return `<g class="GraphBarWrapper">${bar}<line class="DiskPoint" x1="${x}"/><rect class="GraphBarEmpty"/></g>`;
}

function graph(samples) {
    return `<div class="DownloadsPage"><div class="DiskGraph"><svg viewBox="0 -20 120.5 120">
        ${samples}<path class="disk" d="M0,100L120,30"/>
    </svg></div></div>`;
}

test("plots Steam's network samples without replacing the disk path or hover targets", async () => {
    const w = page(graph(sample(96, null) + sample(97, 23.7) + sample(98, 45)));
    const svg = w.document.querySelector("svg");
    const hit = svg.querySelector(".GraphBarEmpty");
    load(w, "js/downloads-graph.js");
    await tick(40);
    const layer = svg.querySelector(".lumen-network");
    assert.equal(layer.getAttribute("pointer-events"), "none");
    assert.equal(layer.lastElementChild.getAttribute("d"), "M96,100L97,23.7L98,45");
    assert.equal(svg.querySelector(".disk").getAttribute("d"), "M0,100L120,30");
    assert.equal(svg.querySelector(".GraphBarEmpty"), hit);
    svg.querySelector(".GraphBarDownload").setAttribute("y", "10");
    await tick(40);
    assert.equal(layer.lastElementChild.getAttribute("d"), "M96,100L97,10L98,45");
    assert.equal(svg.querySelectorAll(".lumen-network").length, 1);
});

test("shows gaps as idle, clears stale data and reconnects when Steam rebuilds the graph", async () => {
    const w = page(graph(sample(10, 5) + sample(14, 30)));
    load(w, "js/downloads-graph.js");
    await tick(40);
    const line = () => w.document.querySelector(".lumen-network")?.lastElementChild.getAttribute("d");
    assert.equal(line(), "M10,5L11,100L13,100L14,30");
    w.document.querySelectorAll(".GraphBarWrapper").forEach(group => group.remove());
    await tick(40);
    assert.equal(line(), undefined);
    w.document.body.innerHTML = graph(sample(119, 40));
    await tick(40);
    assert.equal(line(), "M118,100L119,40");
});
