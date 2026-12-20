// Reading the theme's selectors: which ones there are, what to look for in a
// live window, and which carry a class name Steam generated.

const STATES = new Set(["hover", "active", "focus", "focus-visible", "focus-within", "visited"]);
const OLD_PSEUDO_ELEMENTS = new Set(["before", "after", "first-line", "first-letter"]);

// Index just past the string, bracket, parenthesis or block that opens at `i`.
function skip(text, i) {
    const open = text[i];
    const close = { "(": ")", "[": "]", "{": "}" }[open] || open;
    const quoted = close === open;
    for (let j = i + 1; j < text.length; j++) {
        if (text[j] === "\\") j++;
        else if (text[j] === close) return j + 1;
        else if (!quoted && `"'([{`.includes(text[j])) j = skip(text, j) - 1;
    }
    return text.length;
}

function splitList(text) {
    const parts = [];
    let start = 0;
    for (let i = 0; i < text.length; i++) {
        if (`"'([`.includes(text[i])) i = skip(text, i) - 1;
        else if (text[i] === ",") { parts.push(text.slice(start, i)); start = i + 1; }
    }
    parts.push(text.slice(start));
    return parts.map(p => p.trim()).filter(Boolean);
}

function walk(css, out) {
    let start = 0;
    for (let i = 0; i < css.length; i++) {
        if (`"'([`.includes(css[i])) i = skip(css, i) - 1;
        else if (css[i] === ";") start = i + 1;
        else if (css[i] === "{") {
            const end = skip(css, i);
            const prelude = css.slice(start, i).trim();
            if (!prelude.startsWith("@")) splitList(prelude).forEach(s => out.add(s.replace(/\s+/g, " ")));
            else if (!/^@(-\w+-)?keyframes/.test(prelude)) walk(css.slice(i + 1, end - 1), out);
            i = end - 1;
            start = end;
        }
    }
}

function cssSelectors(css) {
    const out = new Set();
    walk(css.replace(/\/\*[\s\S]*?\*\//g, ""), out);
    return [...out];
}

// One compound selector without states and pseudo-elements. null: it was only
// a pseudo-element. "*": only states were on it.
function cleanCompound(text) {
    let out = "";
    let hadState = false;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === "[") {
            const end = skip(text, i);
            out += text.slice(i, end);
            i = end - 1;
        } else if (text[i] === "\\") {
            out += text[i] + text[++i];
        } else if (text[i] !== ":") {
            out += text[i];
        } else {
            if (text[i + 1] === ":") return out || null;
            const name = /^[\w-]*/.exec(text.slice(i + 1))[0];
            let end = i + 1 + name.length;
            let args = null;
            if (text[end] === "(") {
                const close = skip(text, end);
                args = text.slice(end + 1, close - 1);
                end = close;
            }
            if (OLD_PSEUDO_ELEMENTS.has(name)) return out || null;
            if (STATES.has(name)) hadState = true;
            else if (args !== null && /^(is|where|has|not)$/.test(name)) {
                const list = splitList(args);
                const cleaned = list.map(clean);
                // :not(x:hover) also holds for every x at rest, so an alternative
                // with a state goes; elsewhere an emptied one matches anything.
                const kept = name === "not" ? list.filter((a, n) => cleaned[n] === a) : cleaned.filter(a => a && a !== "*");
                if (name === "not" ? kept.length : kept.length === list.length) out += `:${name}(${kept.join(", ")})`;
                else hadState = true;
            } else out += text.slice(i, end);
            i = end - 1;
        }
    }
    return out || (hadState ? "*" : null);
}

function clean(selector) {
    const parts = [];
    let combinator = "";
    let buffer = "";
    const push = () => {
        if (!buffer) return;
        parts.push({ combinator, text: buffer });
        combinator = buffer = "";
    };
    for (let i = 0; i < selector.length; i++) {
        const c = selector[i];
        if (`"'([`.includes(c)) {
            const end = skip(selector, i);
            buffer += selector.slice(i, end);
            i = end - 1;
        } else if (c === "\\") {
            buffer += c + selector[++i];
        } else if (/[\s>+~]/.test(c)) {
            push();
            if (!/\s/.test(c)) combinator = c;
        } else buffer += c;
    }
    push();
    const kept = parts.map(p => ({ ...p, text: cleanCompound(p.text) })).filter(p => p.text !== null);
    if (!kept.length) return null;
    return kept.map((p, n) => (p.combinator ? `${n ? " " : ""}${p.combinator} ` : n ? " " : "") + p.text).join("");
}

// What to query to see whether the element a rule is meant for exists.
function probeSelector(selector) {
    const result = clean(selector);
    return result === "*" ? null : result;
}

// Steam's generated names: 11 base64url characters and a "-", with a "_" in
// front when they start with a digit or "-". The capital or digit keeps
// readable strings such as "lumen-shelf-" out.
const GENERATED = /^(?=[^A-Z0-9]*[A-Z0-9])(?:_(?=[-0-9])[\w-]{11}|[A-Za-z_-][\w-]{10})-$/;
const STRING = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;

function generatedNames(source, ext) {
    const texts = ext === ".css"
        ? cssSelectors(source)
        : source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1").match(STRING) || [];
    const found = new Set();
    for (const text of texts) {
        for (const match of text.matchAll(/\.([\w-]+)|["'`]([\w-]+)["'`]/g)) {
            const name = match[1] || match[2];
            if (GENERATED.test(name)) found.add(name);
        }
    }
    return [...found];
}

module.exports = { cssSelectors, probeSelector, generatedNames };
