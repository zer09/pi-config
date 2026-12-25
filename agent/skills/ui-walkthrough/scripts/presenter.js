// Builds the side-by-side page from window.WALKTHROUGH (the screens file).
// Runs in the live browser with controls, and in record.cjs without them.
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /** Helpers each screen's run(view) receives, one per iframe. */
  function makeView(frame, name) {
    const view = {
      name,
      get win() {
        return frame.contentWindow;
      },
      get doc() {
        return frame.contentDocument;
      },
      $: (selector) => frame.contentDocument?.querySelector(selector),
      wait,
      async until(check, label = "condition", ms = 25000) {
        const end = Date.now() + ms;
        while (Date.now() < end) {
          try {
            const value = check();
            if (value) return value;
          } catch {
            // The frame can be mid-navigation; try again.
          }
          await wait(100);
        }
        throw new Error(`${name}: timed out waiting for ${label}`);
      },
      see: (selector, ms) =>
        view.until(() => view.$(selector), selector, ms),
      /** Full page load. Works with any framework. */
      async load(path) {
        const old = frame.contentDocument;
        frame.contentWindow.location.href = path;
        await view.until(
          () =>
            frame.contentDocument !== old &&
            frame.contentDocument.readyState === "complete",
          path
        );
      },
      /** Vue 3 only: route change without a reload, which keeps app state. */
      async push(route) {
        const root = await view.until(
          () =>
            [...view.doc.querySelectorAll("*")].find((el) => el.__vue_app__),
          "Vue app"
        );
        await root.__vue_app__.config.globalProperties.$router.push(route);
      },
      /** Vue 3 only: setupState of the nearest component that owns `key`. Development builds only. */
      async vueState(selector, key) {
        const el = await view.see(selector);
        let node = el.__vueParentComponent;
        while (node && !(node.setupState && key in node.setupState))
          node = node.parent;
        if (!node) throw new Error(`${name}: no component owns ${key}`);
        return node.setupState;
      },
    };
    return view;
  }

  async function start({ controls = true, seconds = 5 } = {}) {
    const config = window.WALKTHROUGH;
    const height = config.height ?? 900;
    const widths = config.views ?? [
      { name: "desktop", width: 1440 },
      { name: "mobile", width: 390 },
    ];
    const total = widths.reduce((sum, v) => sum + v.width, 0);
    const scale = controls
      ? Math.min(
          1,
          (innerHeight - 76) / height,
          (innerWidth - 40 - 20 * widths.length) / total
        )
      : 1;
    const gap = controls ? 20 : 30;

    document.body.style.cssText =
      "margin:0;overflow:hidden;background:#555;color:#fff;font:600 " +
      (controls ? "18px" : "24px") +
      " Arial,sans-serif";
    document.body.innerHTML =
      `<div style="height:${controls ? 56 : 70}px;display:flex;gap:12px;align-items:center;justify-content:center">` +
      (controls
        ? ["Back", "Pause", "Next"]
            .map(
              (label) =>
                `<button data-act="${label}" style="font:600 16px Arial;padding:8px 16px;border:0;border-radius:8px;cursor:pointer">${label}</button>`
            )
            .join("")
        : "") +
      `<span data-caption></span></div><div style="display:flex;justify-content:center;gap:${gap}px">` +
      widths
        .map(
          (v) =>
            `<div style="width:${v.width * scale}px;height:${height * scale}px;overflow:hidden;border-radius:10px;background:#fff"><iframe data-view="${v.name}" src="${config.start}" style="width:${v.width}px;height:${height}px;border:0;transform:scale(${scale});transform-origin:0 0"></iframe></div>`
        )
        .join("") +
      "</div>";

    const views = [...document.querySelectorAll("iframe[data-view]")].map(
      (frame) => makeView(frame, frame.dataset.view)
    );
    const caption = document.querySelector("[data-caption]");
    const count = config.screens.length;
    let index = 0;
    let playing = false;
    let timer;
    // Runs one screen at a time, so quick clicks cannot mix two screens.
    let queue = Promise.resolve();

    const visible = (view, selector) =>
      [...view.doc.querySelectorAll(selector)].some(
        (el) => el.getClientRects().length
      );

    async function run(target) {
      // The user already clicked past this one.
      if (index !== target) return;
      const screen = config.screens[target];
      await Promise.all(
        views.map(async (view) => {
          await screen.run(view);
          view.win.scrollTo(0, 0);
        })
      );
      // An animated screen is already moving, so the recorder takes over at once.
      if (screen.animate) return;
      await wait(screen.settle ?? 1000);
      for (const selector of config.busy ?? [])
        await Promise.all(
          views.map((view) =>
            view.until(() => !visible(view, selector), `${selector} to clear`)
          )
        );
      await wait(300);
    }

    function show(next) {
      clearTimeout(timer);
      const target = ((next % count) + count) % count;
      index = target;
      caption.textContent = controls
        ? `${target + 1} / ${count}   ${config.screens[target].caption}`
        : config.screens[target].caption;
      const result = queue.then(() => run(target));
      queue = result.catch((error) => {
        caption.textContent = `${config.screens[target].caption}: ${error.message}`;
        playing = false;
      });
      return result.then(() => {
        if (playing && index === target)
          timer = setTimeout(
            () => show(target + 1).catch(console.error),
            (config.screens[target].seconds ?? seconds) * 1000
          );
        return config.screens[target].caption;
      });
    }

    const setPlaying = (value) => {
      playing = value;
      clearTimeout(timer);
      const button = document.querySelector('[data-act="Pause"]');
      if (button) button.textContent = value ? "Pause" : "Play";
    };
    const actions = {
      Back: () => show(index - 1),
      Next: () => show(index + 1),
      Pause: () => {
        setPlaying(!playing);
        return playing ? show(index + 1) : undefined;
      },
    };
    document.querySelectorAll("[data-act]").forEach((button) => {
      button.onclick = () =>
        Promise.resolve(actions[button.dataset.act]()).catch(console.error);
    });

    window.walkthrough = {
      count,
      views,
      show,
      play: (from = 0) => {
        setPlaying(true);
        return show(from);
      },
      pause: () => setPlaying(false),
    };
    // A cold dev server can take over a minute to compile the first page.
    await Promise.all(
      views.map((view) => view.see(config.ready ?? "body *", 100000))
    );
    return count;
  }

  window.startWalkthrough = start;
})();
