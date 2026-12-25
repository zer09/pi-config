---
name: ui-walkthrough
description: "Present a web app's screens side by side on desktop and mobile in the browser, and record that walkthrough as an MP4 and GIF. Use when the user wants to step through UI changes screen by screen, compare desktop and mobile together, or get a walkthrough video or GIF for PR evidence. Not for recording live clicks, debugging traces, or single screenshots."
---

# UI Walkthrough

Show every changed screen, desktop on the left and mobile on the right, one at a time. The user approves it live, then the same screens are recorded without the controls.

One **screens file** drives both, so what the user approved is what gets recorded:

- `scripts/presenter.js` builds the side-by-side page, with Back, Pause and Next when live.
- `scripts/record.cjs` opens the same page headless and writes the MP4, GIF and a contact sheet.

Go straight to recording when the user only wants the video.

## Boundaries

- Run against a local app. The live view is the real app: tell the user not to submit forms in it. Never submit, sign up, or send anything to reach a screen; set the screen's state instead.
- The recorder blocks every request that is not a read. Mock the ones a screen needs in a setup file.
- Record with made-up people and data. Real profiles from a local database must not reach a PR.
- Uploading a recording needs the user's explicit request.
- Keep screens files and recordings outside shared repositories, in the project's personal evidence folder when it has one.

## 1. List the screens

Follow the order a person meets them. Give each one a short plain caption. Include:

- every screen the change touches, including error and empty states
- animations, as their own screen
- a neighbouring screen that must stay the same, with the reason in its caption

Five seconds each is comfortable. Beyond about 12 screens, split into two walkthroughs.

Write the screens file, and a setup file if screens need mocked data. Read [references/screens-file.md](references/screens-file.md) for the format, helpers and mocking traps.

## 2. Present it live

In Pi, follow the [Browser Harness setup gate](../pi-browser-harness/SKILL.md#required-user-setup-gate) before using any browser tool. If the user already confirmed setup in this session, use the connection check there. Use only a session-owned tab. The isolated recorder is not a substitute for a live preview.

Start the app if it is not running, and wait for its first page to compile. Copy `presenter.js` and the screens file into one temporary folder and serve only that folder:

```bash
uv run --no-project python -m http.server 8123 --bind 127.0.0.1 --directory <folder>
```

In a browser tab you opened, go to a small non-app file on the app's own origin, such as `/package.json` on a Vite dev server. The frames must share the app's origin, and the app must not be running in the outer page. Run this in that tab with `browser_execute_js` in Pi. Set `timeoutMs` to `120000` to allow for a cold start:

```js
for (const file of ["screens.js", "presenter.js"])
  await new Promise((ok, fail) => {
    const script = document.createElement("script");
    script.src = `http://127.0.0.1:8123/${file}`;
    script.onload = ok;
    script.onerror = fail;
    document.head.append(script);
  });
await startWalkthrough();
```

Step through every screen yourself first with `await walkthrough.show(0)`, `await walkthrough.show(1)` and so on. In Pi, use `browser_snapshot` to check the page and `browser_screenshot` to verify each layout. Fix anything half-loaded. Then start it with `await walkthrough.play()`.

Tell the user which tab it is in, list the numbered screens, and ask for the number of any screen that looks wrong. After a code change, reload the tab and run the snippet again.

## 3. Record it

```bash
node scripts/record.cjs --origin http://localhost:8080 \
  --screens <screens.js> --setup <setup.cjs> --out <evidence-folder> --name <name>
```

It needs Node 20 or later, `ffmpeg` and an installed Playwright. Run it outside the app's pinned Node version if that is older. It finds both and never installs anything. Ten screens take about a minute. Allow longer on a cold dev server.

Look at the contact sheet, which is sampled from the finished video. Check every screen for loaders, error banners, missing photos and real names. If one is wrong, fix the screens file and record again; do not deliver around it.

## 4. Hand it over

Give both paths and sizes. Recommend the MP4 for a PR because it is sharper and can be paused, and the GIF where video does not play. Say in the PR that it was captured locally, that the data is made up, and that it is put together from captured screens rather than a recorded session. Record again after any later visual change.

Stop the file server when finished. Leave the app running if the user is still looking.

Done means the user has seen or received every listed screen on both sizes, and the contact sheet shows no defects.

## Maintenance

Follow the [custom skill update process](../../../docs/skills/custom-local-skills-update-process.md).
