# Screens file and setup file

## Screens file

A plain browser script that sets `window.WALKTHROUGH`. It runs in the outer page, never in the app.

```js
window.WALKTHROUGH = {
  start: "/", // first page loaded in both frames
  ready: "#main", // selector that proves the app has started
  busy: [".spinner"], // loaders that must be gone before a still is taken
  // height: 900,
  // views: [{ name: "desktop", width: 1440 }, { name: "mobile", width: 390 }],
  screens: [
    {
      caption: "Dashboard",
      run: async (view) => {
        await view.push("/dashboard");
        await view.see(".dashboard__card");
      },
    },
    {
      caption: "Success animation",
      animate: ".success", // element whose CSS animations are stepped
      run: async (view) => {
        const state = await view.vueState(".checkout", "step");
        state.step = "success";
        await view.see(".success");
      },
    },
  ],
};
```

| Screen option | Meaning |
| --- | --- |
| `run(view)` | Brings one frame to the screen. Runs in every frame at the same time |
| `settle` | Wait before a still, in ms. Default 1000. Raise it for images or entrance animations |
| `seconds` | How long the screen stays. Default 5 |
| `animate` | Record its finite CSS or Web Animations frame by frame |
| `hold` | Seconds to hold the last animated frame. Default 1.5 |

| View helper | Use |
| --- | --- |
| `see(selector)` | Wait for an element. Fails with the selector's name |
| `until(check, label)` | Wait for any condition |
| `load(path)` | Full page load, any framework |
| `push(route)` | Vue Router change without a reload |
| `vueState(selector, key)` | State of the nearest Vue component that owns `key`. Development builds only |
| `$`, `doc`, `win`, `name`, `wait(ms)` | Direct access to the frame |

Make each `run` work from any earlier screen, because Back and looping jump around. Wait for the real content, not just the route.

Only CSS and Web Animations can be stepped. For video, canvas or script-driven motion, show the end state as a still and say so.

## Setup file

Optional, for `record.cjs` only. It receives the Playwright page before anything loads.

```js
module.exports = async ({ page, origin }) => {
  await page.route(/localhost:8000\/.*members/, (route) =>
    route.fulfill({
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "access-control-allow-headers": "content-type, authorization",
      },
      json: { members: [{ id: 1, name: "Test Member" }] },
    })
  );
};
```

- **Include the API host in every pattern.** A bare word such as `/members/` also matches the app's own source files on a dev server, and the app never starts. The recorder stops and names the file when this happens.
- **Answer the preflight too.** A cross-origin API call sends `OPTIONS` first; the headers above cover both. List any custom header the app sends.
- **Mock images on the path the app builds.** Apps often prefix photo names with a storage URL, so a data URL in the payload breaks.
- **Block third-party widgets by host**, such as chat bubbles, unless they are part of the change. Location lookups can also show the user's own country in phone fields.
- "Blocked writes" at the end lists requests that were stopped. Analytics is expected. An app endpoint there means a screen needs a mock.
