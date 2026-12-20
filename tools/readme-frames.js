// Builds the README pictures from raw screenshots: each one becomes a window
// on a dark ground, lit in the game's color (docs/src/frame.html), and the
// banner cycles through several games (docs/src/banner.html). Photographed in
// a headless Edge; animations are put together with ffmpeg.
//   node tools/readme-frames.js <jobs.json>
// Jobs (paths relative to the jobs file):
//   { "out": "a.jpg",  "shot": "raw/a.png", "color": "#e0b25c", "width": 1600, "margin": 64 }
//   { "out": "a.webp", "frames": "raw/a", "fps": 10, "color": "#e0b25c" }   frames: a folder of pictures
//   { "out": "banner.webp", "slides": [{ "shot": "raw/a.png", "color": "#e0b25c" }], "hold": 3, "fade": 0.8 }
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const { pathToFileURL } = require("url");

const EDGE = process.env.LUMEN_BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const SRC = path.join(__dirname, "..", "docs", "src");
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function browser() {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), "lumen-frames-"));
    const child = spawn(EDGE, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
        "--allow-file-access-from-files", "--force-device-scale-factor=1", "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: "ignore" });
    // A free port, which the browser writes into its own profile: a browser
    // that is still closing can never be picked up by mistake.
    let page;
    for (let i = 0; i < 100 && !page; i++) {
        await sleep(100);
        try {
            // Only a port number is taken from the file, nothing else reaches the address.
            const port = Number(fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]);
            if (Number.isInteger(port) && port > 0 && port < 65536) page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === "page");
        } catch { /* not up yet */ }
    }
    if (!page) { child.kill(); throw new Error("headless browser did not start"); }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pending = new Map();
    ws.onmessage = m => {
        const d = JSON.parse(m.data);
        const answer = pending.get(d.id);
        if (typeof answer !== "function") return;   // an event, not a reply
        pending.delete(d.id);
        answer(d);
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
        const timer = setTimeout(() => rej(new Error("the browser did not answer " + method)), 30000);
        pending.set(++id, d => { clearTimeout(timer); if (d.error) rej(new Error(d.error.message)); else res(d.result); });
        ws.send(JSON.stringify({ id, method, params }));
    });
    return { send, close: async () => { await send("Browser.close").catch(() => {}); ws.close(); child.kill(); } };
}

async function load(b, template) {
    await b.send("Page.navigate", { url: pathToFileURL(path.join(SRC, template)).href });
    for (let i = 0; i < 100; i++) {
        const r = await b.send("Runtime.evaluate", { expression: "document.readyState === 'complete' && typeof show === 'function'", returnByValue: true });
        if (r.result.value) return;
        await sleep(50);
    }
    throw new Error("template did not load: " + template);
}

// cut: only photograph the window itself.
async function photograph(b, args, file, cut = false) {
    const r = await b.send("Runtime.evaluate", { expression: `show(${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "show() failed");
    const geo = r.result.value;
    const { width, height } = geo;
    await b.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await b.send("Runtime.evaluate", { expression: "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))", awaitPromise: true });
    const clip = cut ? { x: geo.x, y: geo.y, width: geo.w, height: geo.h, scale: 1 } : { x: 0, y: 0, width, height, scale: 1 };
    const shot = await b.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true, clip });
    fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
    return geo;
}

const encode = (pattern, fps, out, scale) => execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(fps), "-i", pattern,
    "-vf", `scale=${scale}:-2:flags=lanczos`, "-c:v", "libwebp_anim", "-lossless", "0", "-q:v", "70", "-compression_level", "6", "-loop", "0", "-an", out]);

async function main() {
    const jobsFile = path.resolve(process.argv[2]);
    const base = path.dirname(jobsFile);
    const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));
    const url = p => pathToFileURL(path.resolve(base, p)).href;
    const b = await browser();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lumen-shots-"));
    const frame = n => path.join(tmp, `f${String(n).padStart(5, "0")}.png`);
    const pattern = path.join(tmp, "f%05d.png");
    const clear = () => fs.readdirSync(tmp).forEach(f => fs.rmSync(path.join(tmp, f), { recursive: true }));
    try {
        for (const job of jobs) {
            const out = path.resolve(base, job.out);
            fs.mkdirSync(path.dirname(out), { recursive: true });
            clear();
            const size = { width: job.width, margin: job.margin };
            if (job.slides) {
                await load(b, "banner.html");
                const slides = job.slides.map(s => ({ shot: url(s.shot), color: s.color }));
                const fps = job.fps || 15, hold = job.hold || 3, fade = job.fade || 0.8;
                let n = 0;
                for (let s = 0; s < slides.length; s++) {
                    await photograph(b, { slides, mix: s }, frame(n));
                    const still = frame(n++);
                    for (let i = 1; i < Math.round(hold * fps); i++) fs.copyFileSync(still, frame(n++));
                    const steps = Math.round(fade * fps);
                    for (let i = 1; i < steps; i++) {
                        const t = i / steps;
                        await photograph(b, { slides, mix: s + t * t * (3 - 2 * t) }, frame(n++));
                    }
                }
                encode(pattern, fps, out, job.scale || 1200);
            } else if (job.fades) {
                // Each picture in its own light; ffmpeg holds one, fades into
                // the next and ends where it began, so the loop has no seam.
                await load(b, "frame.html");
                const stills = [];
                for (const [i, one] of job.fades.entries()) {
                    stills.push(path.join(tmp, `still${i}.png`));
                    await photograph(b, { shot: url(one.shot), color: one.color, ...size }, stills[i]);
                }
                const fps = job.fps || 12, hold = job.hold || 2.4, fade = job.fade || 0.7;
                const all = [...stills, stills[0]];
                const inputs = all.flatMap((f, i) => ["-loop", "1", "-framerate", String(fps), "-t", String(i === stills.length ? fade : hold + fade), "-i", f]);
                let last = "0:v";
                const chain = all.slice(1).map((f, k) => {
                    const step = `[${last}][${k + 1}:v]xfade=transition=fade:duration=${fade}:offset=${((k + 1) * hold + k * fade).toFixed(3)}[v${k}]`;
                    last = `v${k}`;
                    return step;
                });
                execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", chain.join(";"), "-map", `[${last}]`, "-start_number", "0", pattern]);
                encode(pattern, fps, out, job.scale || 1200);
            } else if (job.frames) {
                // The dark ground is photographed once per light; ffmpeg lays the
                // moving pictures into the window, which is far quicker than
                // photographing every frame.
                await load(b, "frame.html");
                const dir = path.resolve(base, job.frames);
                const files = fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f)).sort();
                const ext = path.extname(files[0]);
                const lights = job.lights || [{ from: 0, color: job.color }];
                for (let k = 0; k < lights.length; k++) {
                    const start = lights[k].from, end = k + 1 < lights.length ? lights[k + 1].from : files.length;
                    const args = { shot: pathToFileURL(path.join(dir, files[start])).href, color: lights[k].color || job.color, ...size };
                    const ground = path.join(tmp, `ground${k}.png`), mask = path.join(tmp, "mask.png");
                    const geo = await photograph(b, args, ground);
                    await photograph(b, { ...args, mask: true }, mask, true);
                    const part = path.join(tmp, `part${k}`);
                    fs.mkdirSync(part);
                    for (let i = start; i < end; i++) fs.copyFileSync(path.join(dir, files[i]), path.join(part, `s${String(i - start).padStart(5, "0")}${ext}`));
                    execFileSync("ffmpeg", ["-v", "error", "-y", "-loop", "1", "-i", ground, "-framerate", "1", "-i", path.join(part, `s%05d${ext}`), "-loop", "1", "-i", mask,
                        "-filter_complex", `[1:v]scale=${geo.w}:${geo.h}:flags=lanczos,format=rgba[v];[2:v]format=gray,fps=1[m];[v][m]alphamerge[a];[0:v]fps=1[g];[g][a]overlay=${geo.x}:${geo.y}:shortest=1`,
                        "-frames:v", String(end - start), "-start_number", String(start), pattern]);
                    fs.rmSync(part, { recursive: true, force: true });
                    fs.rmSync(ground);
                    fs.rmSync(mask);
                }
                encode(pattern, job.fps || 10, out, job.scale || 1200);
            } else {
                await load(b, "frame.html");
                await photograph(b, { shot: url(job.shot), color: job.color, ...size }, frame(0));
                execFileSync("ffmpeg", ["-v", "error", "-y", "-i", frame(0), "-q:v", "3", "-frames:v", "1", "-update", "1", out]);
            }
            console.log("built", job.out, `${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
        }
    } finally {
        await b.close();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}

module.exports = { browser, sleep };
if (require.main === module) main().catch(e => { console.error(String(e.stack || e)); process.exit(1); });
