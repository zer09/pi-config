---
name: ui-walkthrough
description: "Show web UI changes side by side, compare responsive layouts at multiple phone widths, or run different mobile scenarios in parallel. Use for live screen walkthroughs, visual checks across views, and MP4 or GIF walkthroughs for PR evidence. Not for recording live clicks, debugging traces, generating Playwright tests, or single screenshots."
---

# UI Walkthrough

Choose the mode that matches the request:

- **Walkthrough** (default): show the same screen on desktop and mobile, then advance together.
- **Responsive**: compare the same screen at several mobile widths.
- **Parallel**: give each mobile view a named scenario with its own steps, checks and controls.

One **screens file** drives both, so what the user approved is what gets recorded:

- `scripts/presenter.js` builds the live page with controls. Mobile views wrap onto more rows as needed.
- `scripts/record.cjs` opens the same page headless and writes the MP4, GIF and a contact sheet.

Go straight to recording when the user only wants the video.

## Boundaries

- Run against a local app. The live view is the real app: tell the user not to submit forms in it. Never submit, sign up, or send anything to reach a screen; set the screen's state instead.
- All views share cookies and browser storage. Use local fixtures or per-view state, not different logins. These are viewport checks, not separate devices.
- The recorder blocks non-read HTTP methods by default. Mock required responses in a setup file. These mocks do not protect the live app.
- Record with made-up people and data. Real profiles from a local database must not reach a PR.
- Uploading a recording needs the user's explicit request.
- Keep screens files and recordings outside shared repositories, in the project's personal evidence folder when it has one.

## 1. List the screens

Follow the order a person meets them. Give each one a short plain caption. Include:

- every screen the change touches, including error and empty states
- animations, as their own screen
- a neighbouring screen that must stay the same, with the reason in its caption

Five seconds each is comfortable. Beyond about 12 screens, split into two walkthroughs.

Write the screens file, and a setup file if screens need mocked data. Read [references/screens-file.md](references/screens-file.md) for mode examples, helpers and mocking traps. In parallel mode, check the expected result in every step and throw a short, non-sensitive error on mismatch.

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
    script.charset = "utf-8";
    script.src = `http://127.0.0.1:8123/${file}`;
    script.onload = ok;
    script.onerror = fail;
    document.head.append(script);
  });
await startWalkthrough();
```

- **Walkthrough or responsive:** check each screen with `await walkthrough.show(0)`, `await walkthrough.show(1)` and so on. Start the loop with `await walkthrough.play()`.
- **Parallel:** use **Run all** or `walkthrough.play()`. Watch each phone independently until it passes or fails. Check `walkthrough.views.map(v => [v.name, v.card.dataset.state])` for all results, including rows below the fold. Retry failed steps after correcting the issue. A paused or failed scenario is not a pass.

In Pi, use `browser_snapshot` to check the page and `browser_screenshot` to verify each layout. Inspect every row. Tell the user which tab it is in and list the screens or scenario results. After a code change, reload the tab and run the snippet again.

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

Done means the user has seen or received every requested view, scenario checks passed, and any recording passed the contact sheet review. Report anything that remains blocked or failed.

## Maintenance

Follow the [custom skill update process](../../../docs/skills/custom-local-skills-update-process.md).
