/**
 * Pozele pentru întrebările din Lumea Online, făcute din scenele lecțiilor.
 * Cu `npm run dev` pornit:  node tools/quiz/shots.mjs [nume...]
 * Fără nume le reface pe toate. Rezultatul: public/quiz/<nume>.webp, 960 × 600.
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Numele scenelor, din src/pages/online/shots/ShotPage.tsx
const page = await readFile(new URL("../../src/pages/online/shots/ShotPage.tsx", import.meta.url), "utf8");
const ALL = [...page.matchAll(/^  "([a-z-]+)": \(after\)/gm)].flatMap(([, q]) => [`${q}-1`, `${q}-2`]);
const SITE = process.env.SITE ?? "http://localhost:5173";
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
/** Cât așteptăm mișcarea de la început, după ce a apărut scena */
const SETTLE_MS = 5500;
/** O poză mai mică de atât e goală: modelele 3D încă se încarcă */
const EMPTY_BYTES = 8000;
const PORT = 9333;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const wanted = process.argv.slice(2);
const names = wanted.length > 0 ? ALL.filter((n) => wanted.some((w) => n.startsWith(w))) : ALL;
const profile = await mkdtemp(join(tmpdir(), "quiz-shots-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });

async function shoot(name) {
  const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((open, fail) => Object.assign(socket, { onopen: open, onerror: fail }));
  const waiting = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message.result);
  };
  const send = (method, params = {}) => new Promise((done) => {
    waiting.set(++id, done);
    socket.send(JSON.stringify({ id, method, params }));
  });
  await send("Emulation.setDeviceMetricsOverride", { width: 480, height: 300, deviceScaleFactor: 2, mobile: false });
  await send("Page.navigate", { url: `${SITE}/proba/poze/${name}` });
  const drawn = async () => (await send("Runtime.evaluate", { expression: "!!document.querySelector('.shot canvas, .shot svg')" })).result.value;
  for (let i = 0; i < 60 && !(await drawn()); i++) await wait(250);
  let image = Buffer.alloc(0);
  for (let i = 0; i < 5 && image.length < EMPTY_BYTES; i++) {
    await wait(SETTLE_MS);
    image = Buffer.from((await send("Page.captureScreenshot", { format: "webp", quality: 82 })).data, "base64");
  }
  if (image.length < EMPTY_BYTES) throw new Error(`${name} a ieșit goală`);
  await writeFile(new URL(`../../public/quiz/${name}.webp`, import.meta.url), image);
  console.log(name, `${Math.round(image.length / 1024)} KB`);
  await send("Page.close");
}

try {
  for (let i = 0; i < 50 && !(await fetch(`http://127.0.0.1:${PORT}/json/version`).catch(() => null)); i++) await wait(200);
  // Câte două deodată: mai multe scene 3D s-ar încetini una pe alta.
  const left = [...names];
  await Promise.all([1, 2].map(async () => {
    for (let name = left.shift(); name; name = left.shift()) await shoot(name);
  }));
} finally {
  chrome.kill();
  await wait(500);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
}
