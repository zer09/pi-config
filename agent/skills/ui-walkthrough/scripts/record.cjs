#!/usr/bin/env node
/**
 * Records a screens file as MP4, GIF and a contact sheet.
 * Still screens are one lossless capture held for their duration. Animated
 * screens are stepped frame by frame, so playback never stutters.
 *
 * node record.cjs --origin http://localhost:8080 --screens screens.js --out DIR
 *   [--setup setup.cjs] [--name walkthrough] [--seconds 5] [--fps 25] [--gif-width 1280]
 * PLAYWRIGHT_MODULE and CHROMIUM_PATH override discovery.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile, execFileSync } = require("node:child_process");
const { promisify } = require("node:util");
const run = promisify(execFile);

if (Number(process.versions.node.split(".")[0]) < 20) {
  console.error(
    `Playwright needs Node 20+, this is ${process.versions.node}. Use a newer Node here; the app can keep its own.`
  );
  process.exit(2);
}

const args = {};
for (let i = 2; i < process.argv.length; i += 2)
  args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
for (const key of ["origin", "screens", "out"])
  if (!args[key]) {
    console.error(`Missing --${key}`);
    process.exit(2);
  }
const origin = new URL(args.origin).origin;
const seconds = Number(args.seconds ?? 5);
const fps = Number(args.fps ?? 25);
const name = args.name ?? "walkthrough";
const out = path.resolve(args.out);

/** Finds an installed Playwright without installing one. */
function loadPlaywright() {
  const roots = [];
  try {
    roots.push(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim());
  } catch {
    // npm is optional.
  }
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    path.join(process.cwd(), "node_modules/playwright"),
    "playwright",
    ...roots.flatMap((root) => [
      path.join(root, "playwright"),
      path.join(root, "@playwright/cli/node_modules/playwright"),
    ]),
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // Try the next location.
    }
  }
  throw new Error("Playwright not found. Set PLAYWRIGHT_MODULE to its folder.");
}

/**
 * Launches the matching browser, or the newest installed one when Playwright
 * was updated without downloading its new build.
 */
async function launch(chromium) {
  const explicit = process.env.CHROMIUM_PATH;
  if (explicit) return chromium.launch({ executablePath: explicit });
  try {
    return await chromium.launch();
  } catch (error) {
    if (!/Executable doesn't exist/.test(error.message)) throw error;
    const cache =
      process.env.PLAYWRIGHT_BROWSERS_PATH ??
      path.join(os.homedir(), ".cache/ms-playwright");
    const found = (fs.existsSync(cache) ? fs.readdirSync(cache) : [])
      .filter((dir) => dir.startsWith("chromium_headless_shell-"))
      .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
      .map((dir) =>
        path.join(cache, dir, "chrome-headless-shell-linux64/chrome-headless-shell")
      )
      .find((file) => fs.existsSync(file));
    if (!found) throw new Error("No Chromium found. Set CHROMIUM_PATH.");
    return chromium.launch({ executablePath: found });
  }
}

let reportProblems = () => {};
const ffmpeg = (...a) => run("ffmpeg", ["-v", "error", "-y", ...a]);

(async () => {
  const { chromium } = loadPlaywright();
  const browser = await launch(chromium);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "walkthrough-"));
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(60000);
    const problems = new Set();
    page.on("pageerror", (error) => problems.add(error.message.split("\n")[0]));
    page.on("console", (message) => {
      if (message.type() === "error") problems.add(message.text().split("\n")[0]);
    });
    // A mock that is too broad can swallow the app's own source files, which
    // looks like a slow page. Stop at once and name the file.
    const broken = new Promise((_, reject) => {
      page.on("requestfailed", (request) => {
        if (
          request.resourceType() === "script" &&
          request.url().startsWith(`${origin}/`) &&
          request.failure()?.errorText === "net::ERR_FAILED"
        )
          reject(new Error(`App file blocked, check --setup: ${request.url()}`));
      });
    });
    broken.catch(() => {});
    reportProblems = () =>
      [...problems].slice(0, 8).forEach((text) => console.error(`page: ${text}`));

    // Read-only by default: a recording must not create data. Setup handlers
    // are registered later, so they run first and can answer these requests.
    const blocked = new Set();
    await page.route("**/*", (route) => {
      const request = route.request();
      if (["GET", "HEAD", "OPTIONS"].includes(request.method()))
        return route.continue();
      blocked.add(`${request.method()} ${new URL(request.url()).pathname}`);
      return route.abort();
    });
    if (args.setup)
      await require(path.resolve(args.setup))({ page, origin });
    await page.route(`${origin}/__walkthrough`, (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html><body>" })
    );

    await page.goto(`${origin}/__walkthrough`);
    await page.addScriptTag({ path: path.resolve(args.screens) });
    await page.addScriptTag({ path: path.join(__dirname, "presenter.js") });
    const size = await page.evaluate(() => window.startWalkthrough.recordingSize());
    await page.setViewportSize(size);
    const count = await Promise.race([
      page.evaluate(() => window.startWalkthrough({ controls: false })),
      broken,
    ]);

    const list = [];
    const samples = [];
    let clock = 0;
    const snap = async (duration) => {
      const file = path.join(work, `${String(list.length).padStart(5, "0")}.png`);
      await page.screenshot({ path: file });
      list.push({ file, duration });
      clock += duration;
    };

    for (let i = 0; i < count; i++) {
      // A later screen can load its own script after the app has started.
      const caption = await Promise.race([
        page.evaluate((n) => window.walkthrough.show(n), i),
        broken,
      ]);
      // Advance the recording together, even when phones have different steps and durations.
      const { length, duration } = await page.evaluate(({ n, seconds }) => {
        let length = 0;
        let duration = 0;
        window.__animations = [];
        for (const view of window.walkthrough.views) {
          const screen = view.screens[n];
          if (!screen) continue;
          if (!screen.animate) {
            duration = Math.max(duration, screen.seconds ?? seconds);
            continue;
          }
          const ends = view.animations.map((a) => a.effect.getComputedTiming().endTime);
          const end = Math.max(0, ...ends.filter(Number.isFinite));
          if (!end)
            throw new Error(`${view.name} (${screen.caption}): no finite animation in ${screen.animate}`);
          window.__animations.push(...view.animations);
          length = Math.max(length, end);
          duration = Math.max(duration, end / 1000 + (screen.hold ?? 1.5));
        }
        return { length, duration };
      }, { n: i, seconds });
      const from = clock;
      if (length) {
        const frames = Math.ceil((length / 1000) * fps);
        for (let f = 0; f <= frames; f++) {
          await page.evaluate((t) => {
            for (const a of window.__animations) a.currentTime = t;
          }, Math.min(length, (f * 1000) / fps));
          await snap(1 / fps);
        }
        const hold = duration - length / 1000;
        list.at(-1).duration += hold;
        samples.push(from + (length / 1000) * 0.4);
        clock += hold;
        samples.push(clock - hold / 2);
      } else {
        await snap(duration);
        samples.push((from + clock) / 2);
      }
      console.log(`${i + 1}/${count} ${caption}`);
    }

    // The concat format ignores the last duration unless the file is repeated.
    const listFile = path.join(work, "list.txt");
    fs.writeFileSync(
      listFile,
      list.map((x) => `file '${x.file}'\nduration ${x.duration}`).join("\n") +
        `\nfile '${list.at(-1).file}'\n`
    );
    fs.mkdirSync(out, { recursive: true });
    const mp4 = path.join(out, `${name}.mp4`);
    const gif = path.join(out, `${name}.gif`);
    const sheet = path.join(out, `${name}-sheet.png`);
    const { stdout: encoders } = await run("ffmpeg", ["-hide_banner", "-encoders"]);
    const codec = encoders.includes("libx264")
      ? ["-c:v", "libx264", "-crf", "18"]
      : ["-c:v", "libopenh264", "-b:v", "5M"];
    const input = ["-f", "concat", "-safe", "0", "-i", listFile];
    const end = ["-t", clock.toFixed(2)];
    await Promise.all([
      ffmpeg(...input, "-vf", `fps=${fps},format=yuv420p`, ...codec, "-movflags", "+faststart", ...end, mp4),
      ffmpeg(
        ...input,
        "-filter_complex",
        `fps=${fps / 2},scale=${args["gif-width"] ?? 1280}:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
        ...end,
        gif
      ),
    ]);
    // Sampled from the finished video, so the sheet proves what was encoded.
    await Promise.all(
      samples.map((t, i) =>
        ffmpeg("-ss", t.toFixed(2), "-i", mp4, "-frames:v", "1", path.join(work, `s${String(i).padStart(3, "0")}.png`))
      )
    );
    await ffmpeg(
      "-i", path.join(work, "s%03d.png"),
      "-vf", `scale=640:-2,tile=3x${Math.ceil(samples.length / 3)}:padding=8:color=gray`,
      "-frames:v", "1", sheet
    );
    for (const file of [mp4, gif, sheet])
      console.log(`${(fs.statSync(file).size / 1024).toFixed(0)} KB  ${file}`);
    console.log(`${clock.toFixed(1)}s, ${size.width}x${size.height}`);
    if (blocked.size) console.log(`Blocked writes: ${[...blocked].join(", ")}`);
  } finally {
    await browser.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(`FAILED: ${error.message.split("\n")[0]}`);
  reportProblems();
  process.exit(1);
});
