// What did a Steam update break? Visits the views in doctor-views.js in the
// running client, notes which theme selectors match, and compares that with
// the last good run.
//   npm run doctor                     report what stopped matching
//   npm run doctor -- --save           accept the current state as the baseline
//   npm run doctor -- --unmatched      list selectors that matched nowhere
//   node tools/doctor.js hooks <target> <class name…>
//   node tools/doctor.js same <target> <selector A> <selector B>
// Steam must run with remote debugging (see CLAUDE.md). The run moves the
// Steam window from view to view and back.
const fs = require("fs");
const path = require("path");
const { cssSelectors, probeSelector } = require("./selectors");
const { compare, toBaseline } = require("./baseline");
const cdp = require("./cdp");

const ROOT = path.join(__dirname, "..");
const BASELINE = process.env.LUMEN_BASELINE || path.join(ROOT, "dev", "doctor-baseline.json");
const THEME = "/themes/Lumen/";
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The stylesheets skin.json loads, with their selectors.
function themeFiles(root) {
    const skin = JSON.parse(fs.readFileSync(path.join(root, "skin.json"), "utf8"));
    const refs = (skin.Patches || []).map(p => p.TargetCss)
        .concat(Object.values(skin.Conditions || {}).flatMap(c => Object.values(c.values || {}).map(v => v.TargetCss?.src)));
    return Object.fromEntries([...new Set(refs.filter(Boolean))].map(rel => [rel, cssSelectors(fs.readFileSync(path.join(root, rel), "utf8"))]));
}

// The files skin.json loads only for one value of a setting. With other ones
// loaded, the theme builds and styles other things. The accent only recolors.
function settingFiles(root) {
    const skin = JSON.parse(fs.readFileSync(path.join(root, "skin.json"), "utf8"));
    const refs = Object.entries(skin.Conditions || {}).filter(([name]) => name !== "Accent")
        .flatMap(([, c]) => Object.values(c.values || {}).flatMap(v => [v.TargetCss?.src, v.TargetJs?.src]));
    return [...new Set(refs.filter(Boolean))];
}

// Which theme files a window has: those it links or runs, and for a themed web
// page those skin.json patches into its address.
function appliedFiles(hrefs, url, skin, themed) {
    const files = hrefs.filter(h => h.includes(THEME)).map(h => h.split(THEME)[1].split("?")[0]);
    if (themed && url) {
        for (const p of skin.Patches || []) {
            if (p.TargetCss && p.MatchRegexString.startsWith("^http") && new RegExp(p.MatchRegexString).test(url)) files.push(p.TargetCss);
        }
    }
    return [...new Set(files)];
}

const matchExpression = probes => `${JSON.stringify(probes)}.map(s => {
    if (!s) return false;
    try { return !!document.querySelector(LumenSel(s)); } catch { return false; }
})`;

async function look(driver, view, files, settings) {
    if (view.prepare) await driver.evaluate(view, view.prepare);
    const loaded = new Set(await driver.loadedFiles(view));
    const seen = {};
    for (const [rel, selectors] of Object.entries(files)) {
        if (!loaded.has(rel)) continue;
        const hits = await driver.evaluate(view, matchExpression(selectors.map(probeSelector)));
        seen[rel] = { selectors, matched: selectors.filter((s, n) => hits[n]) };
    }
    const anchors = {};
    for (const [name, expression] of Object.entries(view.anchors || {})) anchors[name] = !!await driver.evaluate(view, expression);
    return { files: seen, anchors, settings: settings.filter(f => loaded.has(f)).sort() };
}

const fill = (view, app) => Object.fromEntries(Object.entries(view).map(([key, value]) =>
    [key, typeof value === "string" ? value.replaceAll("{app}", app) : value]));

async function runViews(driver, views, files, app, settings = []) {
    const result = { app, views: {}, skipped: {} };
    const start = await driver.current();
    try {
        for (const view of views) {
            try {
                const filled = fill(view, app);
                if (!await driver.open(filled)) { result.skipped[view.name] = "did not load"; continue; }
                const seen = await look(driver, filled, files, settings);
                if (!Object.keys(seen.files).length) { result.skipped[view.name] = "no Lumen stylesheet on it"; continue; }
                result.views[view.name] = seen;
            } catch (e) {
                result.skipped[view.name] = e.message;
            }
        }
    } finally {
        await driver.restore(start);
    }
    return result;
}

// ---- Looking at one page ----

const hooksExpression = names => `${JSON.stringify(names)}.map(name => {
    const found = [...document.querySelectorAll("." + CSS.escape(name))];
    const describe = el => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") +
        [...el.attributes].filter(a => /^(data-|aria-|role$|name$|type$|href$)/.test(a.name)).map(a => " " + a.name + "=" + JSON.stringify(a.value.slice(0, 60))).join("");
    const chain = el => { const out = []; for (; el && el !== document.body && out.length < 6; el = el.parentElement) out.push(describe(el)); return out; };
    return { name, count: found.length, elements: found.slice(0, 2).map(chain) };
})`;

const sameExpression = (a, b) => `(() => {
    const find = s => [...document.querySelectorAll(typeof LumenSel === "function" ? LumenSel(s) : s)];
    const one = find(${JSON.stringify(a)});
    const two = find(${JSON.stringify(b)});
    if (!one.length && !two.length) return "nothing to compare: neither selector matches";
    const both = one.filter(e => two.includes(e)).length;
    if (both === one.length && both === two.length) return "same (" + both + " element" + (both === 1 ? "" : "s") + ")";
    return "differs: " + one.length + " and " + two.length + " elements, " + both + " in both";
})()`;

// ---- The running client ----

// A window that closes or reloads mid-request never answers.
function within(ms, promise) {
    let timer;
    const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("the window did not answer")), ms); });
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

const SHARED = "(window.opener || window)";

// The expression with LumenSel from this checkout's shared/names.js. The
// window's own copy stays as it is.
function withNames(expression) {
    const names = fs.readFileSync(path.join(ROOT, "shared", "names.js"), "utf8");
    return `(() => {
const LumenSel = (() => { const window = { opener: globalThis.opener, MILLENNIUM_API: globalThis.MILLENNIUM_API };
${names}
return window.LumenSel; })();
return (${expression});
})()`;
}

async function connect() {
    const skin = JSON.parse(fs.readFileSync(path.join(ROOT, "skin.json"), "utf8"));
    const sessions = new Map();
    const web = new Map();   // view name → its browser window

    async function run(target, expression) {
        const url = target.webSocketDebuggerUrl;
        let s = sessions.get(url);
        const opened = !s;
        if (opened) sessions.set(url, s = await within(10000, cdp.session(url)));
        let reply;
        try {
            // A view Steam does not show counts as hidden: it renders no frames, so
            // lazy content never loads and Lumen's scripts never run. Lasts as long
            // as the session.
            if (opened) await within(10000, s.send("Emulation.setFocusEmulationEnabled", { enabled: true }));
            reply = await within(10000, s.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, allowUnsafeEvalBlockedByCSP: true }));
        } catch (e) {
            sessions.delete(url);
            s.close();
            throw e;
        }
        const failed = reply.result?.exceptionDetails;
        if (failed) throw new Error(failed.exception?.description || failed.text);
        return reply.result?.result?.value;
    }

    const client = (await cdp.targets()).find(t => t.title === "Steam");
    if (!client) throw new Error("the Steam main window is not open");
    const inClient = expression => run(client, withNames(expression));
    const inView = (view, expression) => run(view.path ? client : web.get(view.name), withNames(expression));
    const ready = view => `(() => { try { return document.readyState === "complete" && !!(${view.ready}); } catch { return false; } })()`;

    async function webWindow(view) {
        const host = new URL(view.url).host;
        for (const t of await cdp.targets()) {
            if (t.url.startsWith("http") && new URL(t.url).host === host && await run(t, withNames(ready(view))).catch(() => false)) return t;
        }
        return null;
    }

    return {
        lastPlayed: () => inClient(`[...${SHARED}.collectionStore.allAppsCollection.allApps]
            .filter(a => a.app_type === 1).sort((a, b) => (b.rt_last_time_played || 0) - (a.rt_last_time_played || 0))[0]?.appid`),
        current: () => inClient(`(() => {
            const local = document.querySelector(LumenSel(".LocalContentContainer"));
            const browser = ${SHARED}.MainWindowBrowserManager;
            return { web: !!local && getComputedStyle(local).display === "none", url: browser?.m_URL, path: browser?.m_lastLocation?.pathname,
                startPage: !!document.querySelector(".lumen-start") };
        })()`),
        async restore(state) {
            await inClient(state.web && /^https:/.test(state.url)
                ? `${SHARED}.MainWindowBrowserManager.ShowURL(${JSON.stringify(state.url)})`
                : `${SHARED}.SteamUIStore.Navigate(${JSON.stringify(state.path || "/library/home")})`);
            // opening it goes to the library, so never on top of a web page
            await inClient(`window.LumenStart?.${state.startPage && !state.web ? "open" : "close"}()`);
        },
        async open(view) {
            // ShowURL, not LoadURL: that loads behind the library, into a view
            // that is 1x1 until shown and so lays the page out like a phone.
            await inClient(view.path
                ? `${SHARED}.SteamUIStore.Navigate(${JSON.stringify(view.path)})`
                : `${SHARED}.MainWindowBrowserManager.ShowURL(${JSON.stringify(view.url)})`);
            // the start page stays over the library views; one view opens it itself
            if (view.path) await inClient("window.LumenStart?.close()");
            for (const until = Date.now() + 15000; Date.now() < until; await sleep(250)) {
                const found = view.path ? await run(client, withNames(ready(view))) : await webWindow(view);
                if (!found) continue;
                if (!view.path) web.set(view.name, found);
                await sleep(1500);   // late content and our own scripts
                return true;
            }
            return false;
        },
        evaluate: inView,
        async loadedFiles(view) {
            const page = await inView(view, `({
                hrefs: [...document.querySelectorAll('link[rel="stylesheet"]')].map(l => l.href)
                    .concat([...document.scripts].map(s => s.src)),
                url: location.href,
                themed: !!getComputedStyle(document.documentElement).getPropertyValue("--lumen-bg").trim(),
            })`);
            return appliedFiles(page.hrefs, view.path ? "" : page.url, skin, page.themed);
        },
        async page(match, expression) {
            const hit = cdp.matcher(match);
            const list = await cdp.targets();
            const target = list.find(t => hit(t.title)) || list.find(t => hit(t.url));
            if (!target) throw new Error(`no window matches ${match}`);
            return run(target, withNames(expression));
        },
        close: () => sessions.forEach(s => s.close()),
    };
}

// The Steam build, for the baseline; unknown outside the Steam folder.
function steamBuild() {
    try {
        return fs.readFileSync(path.join(ROOT, "..", "..", "..", "steamui", "changelist.txt"), "utf8").trim();
    } catch {
        return "unknown";
    }
}

function print(report, baseline, result) {
    if (!baseline) console.log("No baseline yet: run `npm run doctor -- --save`.");
    else console.log(`Compared with Steam build ${baseline.steam}; now ${result.steam}.`);
    for (const { view, file, selector } of report.broken) console.log(`✗ ${view}: ${file}: ${selector}`);
    for (const { view, name } of report.anchors) console.log(`✗ ${view}: ${name} is gone`);
    const notChecked = baseline ? report.notChecked : Object.entries(result.skipped).map(([view, reason]) => ({ view, reason }));
    for (const { view, reason } of notChecked) console.log(`? ${view} not checked: ${reason}`);
    if (!baseline) return;
    const count = report.broken.length + report.anchors.length;
    const compared = Object.keys(result.views).some(view => baseline.views[view] && !notChecked.some(n => n.view === view));
    if (count) console.log(`${count} thing(s) stopped working.`);
    else console.log(compared ? "Nothing stopped matching in the checked views." : "Nothing could be compared.");
}

function printUnmatched(files, result) {
    for (const [rel, selectors] of Object.entries(files)) {
        const seen = Object.values(result.views).map(v => v.files[rel]).filter(Boolean);
        if (!seen.length) continue;
        const hit = new Set(seen.flatMap(f => f.matched));
        // pseudo-element-only selectors name nothing to look for
        for (const selector of selectors.filter(s => !hit.has(s) && probeSelector(s))) console.log(`unmatched ${rel}: ${selector}`);
    }
}

// Read without asking first whether it exists: the answer could be stale by the time the run writes it.
function readBaseline(file) {
    try {
        return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (e) {
        if (e.code === "ENOENT") return undefined;
        throw e;
    }
}

async function main(args) {
    const [command, target, ...rest] = args;
    const steam = await connect();
    try {
        if (command === "hooks") {
            for (const { name, count, elements } of await steam.page(target, hooksExpression(rest))) {
                console.log(`.${name}: ${count} element(s)`);
                for (const chain of elements) console.log("  " + chain.join("\n    < "));
            }
            return 0;
        }
        if (command === "same") {
            const answer = await steam.page(target, sameExpression(probeSelector(rest[0]), probeSelector(rest[1])));
            console.log(answer);
            return answer.startsWith("same") ? 0 : 1;
        }
        const baseline = readBaseline(BASELINE);
        const files = themeFiles(ROOT);
        const app = baseline?.app || await steam.lastPlayed();
        const result = { steam: steamBuild(), ...await runViews(steam, require("./doctor-views"), files, app, settingFiles(ROOT)) };
        if (!Object.keys(result.views).length) {
            for (const [view, reason] of Object.entries(result.skipped)) console.error(`? ${view} not checked: ${reason}`);
            console.error("No view could be checked.");
            return 2;
        }
        const report = compare(baseline, result);
        print(report, baseline, result);
        if (args.includes("--unmatched")) printUnmatched(files, result);
        if (args.includes("--save")) {
            fs.mkdirSync(path.dirname(BASELINE), { recursive: true });
            fs.writeFileSync(BASELINE, JSON.stringify(toBaseline(result, baseline), null, 1));
            console.log(`Baseline saved to ${BASELINE}`);
            return 0;
        }
        return report.broken.length || report.anchors.length ? 1 : 0;
    } finally {
        steam.close();
    }
}

module.exports = { runViews, themeFiles, settingFiles, appliedFiles, hooksExpression, sameExpression, within, withNames, print, printUnmatched, connect, readBaseline };

if (require.main === module) {
    main(process.argv.slice(2)).then(
        code => { process.exitCode = code; },
        e => {
            console.error(`The doctor cannot run: ${e.message}`);
            console.error("Steam must be running with remote debugging: create the empty file Steam/.cef-enable-remote-debugging, then quit Steam (Steam → Exit) and start it again.");
            process.exitCode = 2;
        });
}
