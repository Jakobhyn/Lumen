// What broke since the last good doctor run. A selector counts as broken only
// if it matched then, is still in the theme and matches nothing now, so rules
// for menus and dialogs that are never open raise no alarm. A view seen with
// other Lumen settings than the baseline is not compared: the theme builds and
// styles other things then.

function differ(before, now) {
    const on = now.filter(f => !before.includes(f));
    const off = before.filter(f => !now.includes(f));
    return [on.length && `on: ${on.join(", ")}`, off.length && `off: ${off.join(", ")}`].filter(Boolean).join("; ");
}

function compare(baseline, result) {
    const report = { broken: [], anchors: [], notChecked: [] };
    if (!baseline) return report;
    report.notChecked = Object.entries(result.skipped).map(([view, reason]) => ({ view, reason }));
    for (const [view, before] of Object.entries(baseline.views)) {
        const now = result.views[view];
        if (!now) continue;
        const changed = before.settings && now.settings && differ(before.settings, now.settings);
        if (changed) {
            report.notChecked.push({ view, reason: `Lumen settings differ from the baseline (${changed}); run with --save` });
            continue;
        }
        for (const [file, matched] of Object.entries(before.files)) {
            const seen = now.files[file];
            if (!seen) continue;   // not loaded: a setting is off
            const exists = new Set(seen.selectors);
            const hit = new Set(seen.matched);
            for (const selector of matched) if (exists.has(selector) && !hit.has(selector)) report.broken.push({ view, file, selector });
        }
        for (const name of before.anchors) if (now.anchors[name] === false) report.anchors.push({ view, name });
    }
    return report;
}

// The next baseline. Views and files this run did not see keep their entries.
function toBaseline(result, previous) {
    const views = { ...previous?.views };
    for (const [view, now] of Object.entries(result.views)) {
        const files = { ...views[view]?.files };
        for (const [file, seen] of Object.entries(now.files)) files[file] = seen.matched;
        const anchors = Object.keys(now.anchors).filter(name => now.anchors[name]);
        views[view] = { files, anchors, ...(now.settings && { settings: now.settings }) };
    }
    return { steam: result.steam, app: result.app, views };
}

module.exports = { compare, toBaseline };
