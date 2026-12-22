// Sanity checks for the theme, run by CI and before a release:
//   node tools/check.js [--tag vX.Y.Z]
// - skin.json parses and every file it references exists
// - every relative @import / url() in theme CSS points at an existing file
// - every theme script passes `node --check`
// - root-colors.css only holds opaque #hex values (anything else breaks Steam's start)
// - theme CSS stays on Lumen's type, spacing and motion scales (see tokens.css)
// - no :has() rule that slows down every change in Steam's main window
// - no new class names that Steam generates (tools/generated-names.json)
// - with --tag, the tag matches the version in skin.json
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { cssSelectors, generatedNames } = require("./selectors");

// LUMEN_ROOT lets the tests point the checks at a fixture theme.
const root = path.resolve(process.env.LUMEN_ROOT || path.join(__dirname, ".."));
const errors = [];
const fail = msg => errors.push(msg);
const exists = rel => fs.existsSync(path.join(root, rel));

let skin;
try {
    skin = JSON.parse(fs.readFileSync(path.join(root, "skin.json"), "utf8"));
} catch (e) {
    console.error(`skin.json: ${e.message}`);
    process.exit(1);
}

for (const key of ["name", "author", "description", "version"]) {
    if (!skin[key]) fail(`skin.json: missing "${key}"`);
}

// Files referenced from skin.json
const refs = new Set();
if (skin.RootColors) refs.add(skin.RootColors);
for (const [i, patch] of (skin.Patches || []).entries()) {
    if (!patch.MatchRegexString) fail(`skin.json: Patches[${i}] has no MatchRegexString`);
    for (const k of ["TargetCss", "TargetJs"]) if (patch[k]) refs.add(patch[k]);
}
for (const [name, cond] of Object.entries(skin.Conditions || {})) {
    if (cond.values && !(cond.default in cond.values)) fail(`skin.json: condition "${name}" default "${cond.default}" is not one of its values`);
    for (const value of Object.values(cond.values || {})) {
        for (const k of ["TargetCss", "TargetJs"]) if (value[k]?.src) refs.add(value[k].src);
    }
}
for (const rel of refs) if (!exists(rel)) fail(`skin.json references missing file: ${rel}`);

// Theme files (everything except dev tooling)
const skip = new Set([".git", ".github", "tools", "test", "dev", "node_modules"]);
function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
        if (skip.has(d.name)) return [];
        const full = path.join(dir, d.name);
        return d.isDirectory() ? walk(full) : [path.relative(root, full).split(path.sep).join("/")];
    });
}
const files = walk(root);

for (const rel of files.filter(f => f.endsWith(".css"))) {
    const css = fs.readFileSync(path.join(root, rel), "utf8");
    for (const [, url] of css.matchAll(/(?:@import\s+url\(|url\()\s*["']?([^"')]+)["']?\s*\)/g)) {
        if (/^(https?:|data:|#)/.test(url)) continue;
        const target = path.posix.join(path.posix.dirname(rel), url);
        if (!exists(target)) fail(`${rel}: url() points at missing file ${url}`);
    }
}

for (const rel of files.filter(f => f.endsWith(".js"))) {
    try {
        execFileSync(process.execPath, ["--check", path.join(root, rel)], { stdio: "pipe" });
    } catch (e) {
        fail(`${rel}: syntax error\n${String(e.stderr).trim()}`);
    }
}

if (skin.RootColors && exists(skin.RootColors)) {
    const css = fs.readFileSync(path.join(root, skin.RootColors), "utf8");
    for (const [, name, value] of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        if (!/^#[0-9a-f]{6}$/i.test(value.trim())) fail(`${skin.RootColors}: ${name} must be an opaque #rrggbb color, got "${value.trim()}"`);
    }
}

// Millennium injects the settings' option files before the theme's own CSS,
// so an option rule with the very same selector as a base rule loses on any
// property they share; it has to be more specific to take effect.
function cssRules(rel) {
    const css = fs.readFileSync(path.join(root, rel), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
    const rules = [];
    for (const [, selectors, body] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
        const props = [...body.matchAll(/([\w-]+)\s*:/g)].map(m => m[1]);
        for (const sel of selectors.split(",").map(s => s.trim()).filter(Boolean)) rules.push({ sel, props });
    }
    return rules;
}

// "border" covers "border-top"; custom properties only match by exact name.
const sameProperty = (a, b) => a === b || (!a.startsWith("--") && !b.startsWith("--") && (a.startsWith(b + "-") || b.startsWith(a + "-")));
const baseCss = files.filter(f => f.endsWith(".css") && !f.startsWith("options/") && !f.startsWith("store/"));
const base = baseCss.flatMap(rel => cssRules(rel).map(r => ({ ...r, rel })));
for (const rel of files.filter(f => f.startsWith("options/") && f.endsWith(".css"))) {
    for (const opt of cssRules(rel)) {
        for (const b of base.filter(b => b.sel === opt.sel)) {
            const shared = opt.props.filter(p => b.props.some(q => sameProperty(p, q)));
            if (shared.length) fail(`${rel}: "${opt.sel}" is overridden by the same selector in ${b.rel} (loads later) for ${shared.join(", ")}; make it more specific`);
        }
    }
}

// Chromium drops a whole rule whose selector nests :has() inside :has().
const nestedHas = sel => {
    let depth = 0, inHas = [];
    for (let i = 0; i < sel.length; i++) {
        if (sel.startsWith(":has(", i)) {
            if (inHas.length) return true;
            inHas.push(depth);
            depth++;
            i += 4;
        } else if (sel[i] === "(") depth++;
        else if (sel[i] === ")") {
            depth--;
            if (inHas.length && inHas[inHas.length - 1] === depth) inHas.pop();
        }
    }
    return false;
};
for (const rel of files.filter(f => f.endsWith(".css"))) {
    for (const { sel } of cssRules(rel)) {
        if (nestedHas(sel)) fail(`${rel}: "${sel}" puts :has() inside :has(); Chromium drops the whole rule`);
    }
}

// Steam rebuilds parts of its window all the time. When a :has() rule ends in
// a selector without a class, id or attribute ("> div", "> *", "svg"), or looks
// for one, Chromium cannot tell which changes matter to it and goes through
// most of the window on each of them: a few such rules once cost 150 ms per
// change. What the main window and the store pages load counts; the others are small.
const HAS = /:has\(/;
function splitTop(sel, separator) {
    const parts = [""];
    let depth = 0;
    for (const c of sel) {
        if (c === "(" || c === "[") depth++;
        else if (c === ")" || c === "]") depth--;
        if (!depth && separator.test(c)) parts.push("");
        else parts[parts.length - 1] += c;
    }
    return parts.map(p => p.trim()).filter(Boolean);
}
function hasArguments(sel) {
    const found = [];
    for (let at = sel.indexOf(":has("); at !== -1; at = sel.indexOf(":has(", at + 1)) {
        let depth = 1, end = at + 5;
        while (end < sel.length && depth) depth += { "(": 1, ")": -1 }[sel[end++]] || 0;
        found.push(sel.slice(at + 5, end - 1));
    }
    return found;
}
const named = compound => /[.#[]/.test(compound);
function slowHas(sel) {
    if (!HAS.test(sel)) return false;
    const compounds = splitTop(sel, /[\s>+~]/);
    const target = compounds[compounds.length - 1];
    if (!HAS.test(target) && !named(target)) return true;
    return hasArguments(sel).some(arg => splitTop(arg, /,/).some(one => !named(splitTop(one, /[\s>+~]/).pop())));
}
// Store pages hold thousands of links and pictures, so there even an attribute
// inside :has() ("[href*=…]", ":not([style])") costs some milliseconds per
// change; store/marks.js names such pieces instead.
const STORE = "https://store.steampowered.com/";
const matches = (pattern, name) => new RegExp(pattern).test(name);
const storeCss = new Set([
    ...(skin.Patches || []).filter(p => matches(p.MatchRegexString, STORE)).map(p => p.TargetCss),
    ...Object.values(skin.Conditions || {}).flatMap(c => Object.values(c.values || {}).map(v => v.TargetCss))
        .filter(t => t?.affects?.some(a => matches(a, STORE))).map(t => t.src),
].filter(Boolean));
for (const rel of storeCss) {
    if (!exists(rel)) continue;
    for (const sel of cssSelectors(fs.readFileSync(path.join(root, rel), "utf8"))) {
        if (slowHas(sel) || hasArguments(sel).some(arg => arg.includes("["))) {
            fail(`${rel}: "${sel}" slows down every change on store pages; mark the element in store/marks.js and use [data-lumen-is~="…"]`);
        }
    }
}
const mainCss = new Set([
    ...(skin.Patches || []).filter(p => new RegExp(p.MatchRegexString).test("Steam")).map(p => p.TargetCss),
    ...Object.values(skin.Conditions || {}).flatMap(c => Object.values(c.values || {}).map(v => v.TargetCss?.src)),
].filter(Boolean));
for (const rel of mainCss) {
    if (!exists(rel)) continue;
    for (const sel of cssSelectors(fs.readFileSync(path.join(root, rel), "utf8"))) {
        if (slowHas(sel)) fail(`${rel}: "${sel}" slows down every change in the window; name a class, id or attribute at the end of the rule and in its :has()`);
    }
}

// Lumen's scales (tokens.css): type sizes come from --lumen-fs-*, spacing
// stays on the 4px grid, durations come from --lumen-dur-*, and labels are
// sentence case without tracking. Only the CSS that skin.json loads counts.
const GRID = new Set([0, 1, 2, 4, 8, 12, 16, 24, 32]);
const SPACING = /^(?:padding|margin|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?$/;
for (const rel of [...refs].filter(f => f.endsWith(".css") && f !== skin.RootColors && f !== "tokens.css")) {
    if (!exists(rel)) continue;
    const css = fs.readFileSync(path.join(root, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, prop, raw] of css.matchAll(/(?:^|[;{\s])([a-z-]+)\s*:\s*([^;{}]*)/g)) {
        const value = raw.replace(/!important/, "").trim();
        const line = `${prop}: ${value}`;
        if (prop === "font-size" || prop === "font") {
            // in the font shorthand, a length after "/" is the line height
            const sizes = [...value.matchAll(/(^|[^/\d.])(\d+(?:\.\d+)?)px/g)];
            if (sizes.length) fail(`${rel}: "${line}" sets a font size outside the type scale; use var(--lumen-fs-*)`);
        } else if (SPACING.test(prop) && !/\b(?:calc|min|max|clamp)\(/.test(value)) {
            const off = [...value.matchAll(/(^|[\s])(\d+)px\b/g)].map(m => +m[2]).filter(n => n < 48 && !GRID.has(n));
            if (off.length) fail(`${rel}: "${line}" is off the 4px spacing grid (${off.join(", ")}px)`);
        } else if (/^(?:transition|transition-duration|animation|animation-duration)$/.test(prop)) {
            const ms = [...value.matchAll(/(\d+(?:\.\d+)?)(ms|s)\b/g)].map(m => m[2] === "s" ? m[1] * 1000 : +m[1]).filter(n => n > 0 && n < 1000);
            if (ms.length) fail(`${rel}: "${line}" uses a raw duration; use var(--lumen-dur-fast|--lumen-dur|--lumen-dur-slow)`);
        } else if (prop === "letter-spacing" && !/^(?:0|0em|normal)$/.test(value)) {
            fail(`${rel}: "${line}" tracks text out; Lumen labels are sentence case without tracking`);
        } else if (prop === "text-transform" && value === "uppercase") {
            fail(`${rel}: "${line}"; Lumen labels are sentence case`);
        }
    }
}

// Steam renames its generated classes with every build, so a rule on one is
// gone after the next update. The list holds the ones still in use; it only
// shrinks.
const listFile = "tools/generated-names.json";
const listed = new Set(exists(listFile) ? JSON.parse(fs.readFileSync(path.join(root, listFile), "utf8")) : []);
const used = new Set();
for (const rel of files.filter(f => /\.(css|js)$/.test(f) && !/^(\.|preview\/|docs\/)/.test(f))) {
    for (const name of generatedNames(fs.readFileSync(path.join(root, rel), "utf8"), path.extname(rel))) {
        used.add(name);
        if (!listed.has(name)) fail(`${rel}: generated class name .${name} changes with Steam builds; hook on an id, data attribute or role instead`);
    }
}
for (const name of listed) if (!used.has(name)) fail(`${listFile}: ${name} is no longer used; remove it from the list`);

const tagArg = process.argv.indexOf("--tag");
if (tagArg !== -1) {
    const tag = process.argv[tagArg + 1] || "";
    if (tag.replace(/^v/, "") !== skin.version) fail(`tag ${tag} does not match skin.json version ${skin.version}`);
}

if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`);
    console.error(`\n${errors.length} problem(s) found.`);
    process.exit(1);
}
console.log(`✓ ${skin.name} ${skin.version}: ${refs.size} referenced files, ${files.length} theme files checked.`);
