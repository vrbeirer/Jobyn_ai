import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const [width, height, url, out, mode = "full"] = process.argv.slice(2);
const W = Number(width);
const H = Number(height);
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const profileRoot = "D:/Jobyn_ai/.tmp/qa/cdp-profiles";
mkdirSync(profileRoot, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 300);
const profile = `${profileRoot}/cdp-profile-${Date.now()}`;

const child = spawn(
  edge,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--hide-scrollbars",
    `--user-data-dir=${profile}`,
    `--remote-debugging-port=${port}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let wsUrl = null;
for (let i = 0; i < 60; i += 1) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`);
    const list = await res.json();
    const page = list.find((t) => t.type === "page");
    if (page?.webSocketDebuggerUrl) {
      wsUrl = page.webSocketDebuggerUrl;
      break;
    }
  } catch {
    /* retry */
  }
  await wait(200);
}

if (!wsUrl) {
  console.error("no devtools page");
  spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
  process.exit(1);
}

const ws = new WebSocket(wsUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});

let id = 0;
const pending = new Map();
const events = new Map();
ws.addEventListener("message", (evt) => {
  const msg = JSON.parse(evt.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  } else if (msg.method) {
    const list = events.get(msg.method) ?? [];
    events.set(msg.method, list);
    for (const fn of list) fn(msg.params);
  }
});

function send(method, params = {}) {
  id += 1;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

function once(method) {
  return new Promise((resolve) => {
    const list = events.get(method) ?? [];
    list.push(resolve);
    events.set(method, list);
  });
}

await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: W,
  height: H,
  deviceScaleFactor: 1,
  mobile: W < 700,
  screenWidth: W,
  screenHeight: H,
});
await send("Page.navigate", { url });
await Promise.race([once("Page.loadEventFired"), wait(15000)]);
await wait(3500);

if (mode === "full-warm") {
  await send("Runtime.evaluate", {
    expression: `(async () => {
      const delay = (ms) => new Promise((r) => setTimeout(r, ms));
      const h = document.documentElement.scrollHeight;
      for (let y = 0; y < h; y += 520) {
        window.scrollTo(0, y);
        await delay(90);
      }
      window.scrollTo(0, h);
      await delay(500);
      window.scrollTo(0, 0);
      await delay(800);
    })()`,
    awaitPromise: true,
  });
}
if (mode === "section") {
  const selector = process.argv[7] ?? "#what";
  await send("Runtime.evaluate", {
    expression: `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return "missing"; const y = el.getBoundingClientRect().top + window.scrollY - 70; window.scrollTo(0, y); return y; })()`,
    returnByValue: true,
  });
  await wait(1800);
}
const metrics = await send("Page.getLayoutMetrics");
const content = metrics.cssContentSize ?? metrics.contentSize;

const info = await send("Runtime.evaluate", {
  expression:
    "JSON.stringify({iw: innerWidth, sw: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight})",
  returnByValue: true,
});

let clip;
if (mode === "full" || mode === "full-warm") {
  clip = { x: 0, y: 0, width: content.width, height: Math.min(content.height, 16384), scale: 1 };
}

const shot = await send("Page.captureScreenshot", {
  format: "png",
  captureBeyondViewport: mode === "full" || mode === "full-warm",
  ...(clip ? { clip } : {}),
});

writeFileSync(out, Buffer.from(shot.data, "base64"));
console.log(info.result.value, "->", out);
ws.close();
spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
