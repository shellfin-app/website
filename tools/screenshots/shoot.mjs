// Takes the website screenshots from the Shellfin frontend running against its in-memory mock backend.
//
//   1. In the app repo: npm run dev -- --port 5199 --strictPort
//   2. Here:            npm install && npx playwright install chromium && npm run shoot
//
// APP_URL overrides the dev server address. The UI language comes from the browser locale (en-US).
// Output: ../../assets/img/screenshots/<name>.webp at 2x and <name>-1x.webp at 1x.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const APP_URL = (process.env.APP_URL || "http://localhost:5199").replace(/\/$/, "");
const OUT = fileURLToPath(new URL("../../assets/img/screenshots/", import.meta.url));
const VIEWPORT = { width: 1440, height: 900 };
const QUALITY = 0.86;

const browser = await chromium.launch();

async function open(query = "") {
  const page = await browser.newPage({ locale: "en-US", viewport: VIEWPORT, deviceScaleFactor: 2 });
  // Headless Chromium draws the WebGL terminal at the wrong scale; without WebGL xterm.js uses its DOM renderer.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return /webgl/.test(type) ? null : getContext.call(this, type, ...args);
    };
  });
  await page.goto(`${APP_URL}/${query}`);
  await page.waitForTimeout(2500);
  return page;
}

// Chromium only writes PNG and JPEG screenshots; its canvas encodes WebP. Writes <name>.webp (2x) and
// <name>-1x.webp (half size) for the page's srcset.
async function save(page, name, clip) {
  const png = await page.screenshot({ clip });
  const conv = await browser.newPage();
  const urls = await conv.evaluate(async ([b64, q]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    return [1, 0.5].map((scale) => {
      const c = Object.assign(document.createElement("canvas"), {
        width: Math.round(img.width * scale),
        height: Math.round(img.height * scale),
      });
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/webp", q);
    });
  }, [png.toString("base64"), QUALITY]);
  await conv.close();
  for (const [suffix, url] of [["", urls[0]], ["-1x", urls[1]]]) {
    const buf = Buffer.from(url.split(",")[1], "base64");
    await writeFile(`${OUT}${name}${suffix}.webp`, buf);
    console.log(`${name}${suffix}.webp  ${(buf.length / 1024).toFixed(0)} KiB`);
  }
}

async function shot(name, fn) {
  try {
    await fn();
  } catch (e) {
    console.error(`${name}: ${e.message}`);
    process.exitCode = 1;
  }
}

await mkdir(OUT, { recursive: true });

await shot("workspace", async () => {
  const p = await open("?open=prod-web-01");
  await p.getByText("docker-compose.yml").first().dblclick({ force: true });
  await p.waitForTimeout(1500);
  await p.locator(".xterm").first().click();
  for (const cmd of ["hostname", "pwd"]) {
    await p.keyboard.type(cmd, { delay: 20 });
    await p.keyboard.press("Enter");
    await p.waitForTimeout(800);
  }
  await save(p, "workspace");
  await p.close();
});

await shot("home", async () => {
  const p = await open();
  await save(p, "home");
  await p.close();
});

await shot("hostkey", async () => {
  const p = await open("?scenario=hostKeyUnknown");
  await p.getByRole("button", { name: "Connect to prod-web-02" }).dblclick();
  await p.getByText("Trust and connect").waitFor();
  await p.waitForTimeout(800);
  await save(p, "hostkey", { x: 330, y: 110, width: 780, height: 580 });
  await p.close();
});

await shot("conflict", async () => {
  const p = await open("?scenario=saveConflict&open=prod-web-01");
  await p.getByText("docker-compose.yml").first().dblclick({ force: true });
  await p.waitForTimeout(1200);
  await p.locator(".cm-content").click();
  await p.keyboard.press("End");
  await p.keyboard.type(" # bump", { delay: 20 });
  await p.keyboard.press("Control+s");
  await p.getByRole("button", { name: "Reload from server" }).waitFor();
  await p.waitForTimeout(600);
  await save(p, "conflict", { x: 300, y: 60, width: 840, height: 660 });
  await p.close();
});

await shot("palette", async () => {
  const p = await open("?open=prod-web-01");
  await p.getByText("Hosts, files, commands").first().click();
  await p.waitForTimeout(500);
  await p.keyboard.type("conn", { delay: 40 });
  await p.waitForTimeout(600);
  await save(p, "palette", { x: 330, y: 40, width: 780, height: 400 });
  await p.close();
});

await browser.close();
