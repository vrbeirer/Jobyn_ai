import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const [width, height, url, exprB64] = process.argv.slice(2);
const W = Number(width);
const H = Number(height);
const expression = Buffer.from(exprB64, "base64").toString("utf8");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const port = 9300 + Math.floor(Math.random() * 300);
const profileRoot = "D:/Jobyn_ai/.tmp/qa/cdp-eval-profiles";
mkdirSync(profileRoot, { recursive: true });
const profile = `${profileRoot}/cdp-eval-profile-${Date.now()}`;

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
const logs = [];
ws.addEventListener("message", (evt) => {
  const msg = JSON.parse(evt.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  } else if (msg.method === "Runtime.consoleAPICalled") {
    const p = msg.params;
    if (["error", "warning"].includes(p.type)) {
      logs.push({ type: p.type, text: p.args.map((a) => a.value ?? a.description ?? a.type).join(" ") });
    }
  } else if (msg.method === "Runtime.exceptionThrown") {
    logs.push({ type: "exception", text: msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text });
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

const result = await send("Runtime.evaluate", {
  expression,
  awaitPromise: true,
  returnByValue: true,
});

console.log(JSON.stringify({ value: result.result?.value, logs }));
ws.close();
spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
