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

  function viewSpecs(config) {
    const mode = config.mode ?? "walkthrough";
    let specs = config.views;
    if (mode === "responsive") {
      specs ??= [320, 360, 390, 412, 430].map((width) => ({ width }));
    } else if (mode === "walkthrough") {
      specs ??= [{ name: "desktop", width: 1440 }, { name: "mobile", width: 390 }];
    } else if (mode !== "parallel") {
      throw new Error(`Unknown walkthrough mode: ${mode}`);
    }
    if (!specs?.length) throw new Error("Provide at least one view");
    return specs.map((spec, i) => {
      const width = spec.width ?? 390;
      const name = spec.name ?? `View ${i + 1}`;
      const screens = mode === "parallel" ? spec.screens : config.screens;
      if (!screens?.length) throw new Error(`${name}: provide at least one screen`);
      return { name, width, screens };
    });
  }

  function render(config, controls) {
    const specs = viewSpecs(config);
    const parallel = config.mode === "parallel";
    const mobile = parallel || config.mode === "responsive";
    const height = config.height ?? 900;
    const gap = controls ? 16 : 30;
    const background = mobile ? "#343940" : "#555";
    document.body.style.cssText = `margin:0;background:${background};color:white;font:600 18px Arial,sans-serif`;
    document.body.innerHTML = `
      <style>
        header, nav { display:flex; gap:10px; align-items:center; justify-content:center; flex-wrap:wrap }
        header { min-height:${controls ? 56 : 70}px; font-size:${controls ? 18 : 24}px; padding:0 12px }
        button { font:600 15px Arial; padding:8px 14px; border:0; border-radius:7px; cursor:pointer }
        button:disabled { cursor:default; opacity:.55 }
        main { display:flex; justify-content:center; gap:${gap}px }
        section { text-align:center; flex:none; overflow-wrap:anywhere }
        .label { display:flex; flex-direction:column; justify-content:center; gap:5px; min-height:48px }
        [data-step] { font-size:15px; color:#dbe4ee }
        [data-state=Passed] [data-step] { color:#83efbb }
        [data-state=Failed] [data-step] { color:#ffb3ac }
        nav { margin:7px 0 12px; gap:6px }
        nav button { padding:7px 10px; font-size:14px }
        .viewport { overflow:hidden; border-radius:10px; background:white; margin:auto }
        iframe { display:block; border:0; transform-origin:0 0 }
      </style>
      <header><span data-caption></span></header><main></main>`;
    const header = document.querySelector("header");
    const grid = document.querySelector("main");
    const actions = parallel ? ["Run all", "Pause all"] : ["Back", "Pause", "Next"];
    if (controls) {
      for (const action of actions) {
        const button = document.createElement("button");
        button.textContent = button.dataset.act = action;
        header.insertBefore(button, header.lastChild);
      }
    }
    const views = specs.map(({ name, width, screens }) => {
      const card = document.createElement("section");
      card.innerHTML = `<div class="viewport"><iframe></iframe></div>`;
      if (mobile) {
        card.insertAdjacentHTML("afterbegin", `<div class="label"><b></b><span data-step role="status"></span></div>`);
        card.querySelector("b").textContent = `${name} \u00b7 ${width}px`;
      }
      const frame = card.querySelector("iframe");
      frame.title = frame.dataset.view = name;
      frame.style.cssText = `width:${width}px;height:${height}px`;
      frame.src = config.start;
      grid.append(card);
      return Object.assign(makeView(frame, name), { card, width, screens });
    });

    const widest = Math.max(...specs.map((v) => v.width));
    const total = specs.reduce((sum, v) => sum + v.width, 0);
    function fit() {
      const available = grid.clientWidth - 32;
      let scale = 1;
      if (controls && mobile) {
        // Wrap instead of shrinking phones beyond recognition. Never reload a running frame.
        const capacity = Math.floor((available + gap) / (widest * 0.78 + gap));
        const columns = Math.max(1, Math.min(views.length, capacity));
        const slot = Math.floor((available - gap * (columns - 1)) / columns);
        const overhead = parallel ? 175 : 125;
        scale = Math.min(1, slot / widest, Math.max(0.75, (innerHeight - overhead) / height));
        grid.style.display = "grid";
        grid.style.gridTemplateColumns = `repeat(${columns}, ${Math.min(slot, widest)}px)`;
      } else if (controls) {
        scale = Math.min(1, (innerHeight - 76) / height, (available - gap * (views.length - 1)) / total);
      }
      for (const { card, width } of views) {
        const box = card.querySelector(".viewport");
        box.style.width = `${width * scale}px`;
        box.style.height = `${height * scale}px`;
        card.querySelector("iframe").style.transform = `scale(${scale})`;
        if (!controls) card.style.width = `${width}px`;
      }
    }
    fit();
    if (controls) window.onresize = fit;
    return views;
  }

  function report(view, index, state, error) {
    const { card, screens } = view;
    card.dataset.state = state;
    const parts = [state, `${index + 1}/${screens.length}`, screens[index].caption, error];
    card.querySelector("[data-step]").textContent = parts.filter(Boolean).join(" \u00b7 ");
  }

  async function runStep(view, screen, controls) {
    await screen.run(view);
    view.win.scrollTo(0, 0);
    if (screen.animate) {
      // Freeze each animation before a slower sibling can make us miss its first frame.
      if (!controls) {
        const element = view.$(screen.animate);
        if (!element) throw new Error(`Missing animation target: ${screen.animate}`);
        view.animations = element.getAnimations({ subtree: true });
        for (const animation of view.animations) {
          animation.pause();
          animation.currentTime = 0;
        }
      }
      return;
    }
    await wait(screen.settle ?? 1000);
    for (const selector of window.WALKTHROUGH.busy ?? []) {
      await view.until(() => ![...view.doc.querySelectorAll(selector)].some(
        (el) => el.getClientRects().length
      ), `${selector} to clear`);
    }
    await wait(300);
  }

  // Each live scenario owns its timer. A failed or paused phone must not stop its neighbors.
  function scenario(view, seconds) {
    const { card, screens } = view;
    const nav = document.createElement("nav");
    nav.setAttribute("aria-label", view.name);
    nav.innerHTML = "<button>Run</button><button>Restart</button><button>Retry</button>";
    card.querySelector(".viewport").before(nav);
    const [toggle, restart, retry] = nav.children;
    let index = 0;
    let timer;
    let pending = false;
    let ready = false;

    function status(state, error) {
      report(view, index, state, error);
      toggle.hidden = state === "Passed" || state === "Failed";
      restart.hidden = state === "Ready";
      toggle.textContent = "Run";
      if (state === "Running") toggle.textContent = "Pause";
      if (state === "Paused") toggle.textContent = "Resume";
      restart.disabled = pending;
      retry.hidden = state !== "Failed";
    }

    async function run(target) {
      if (pending) return;
      clearTimeout(timer);
      index = target;
      pending = true;
      status("Running");
      try {
        if (!ready) {
          await view.see(window.WALKTHROUGH.ready ?? "body *", 100000);
          ready = true;
        }
        await runStep(view, screens[index], true);
      } catch (error) {
        pending = false;
        status("Failed", error.message ?? String(error));
        return;
      }
      pending = false;
      restart.disabled = false;
      if (index === screens.length - 1) {
        status("Passed");
      } else if (card.dataset.state === "Running") {
        timer = setTimeout(() => run(index + 1), (screens[index].seconds ?? seconds) * 1000);
      }
    }

    function pause() {
      if (card.dataset.state !== "Running") return;
      clearTimeout(timer);
      status("Paused");
    }
    toggle.onclick = () => {
      if (card.dataset.state === "Running") return pause();
      // Let an in-flight step finish instead of starting it twice.
      if (pending) return status("Running");
      if (card.dataset.state === "Paused") return run(index + 1);
      return run(0);
    };
    restart.onclick = () => run(0);
    retry.onclick = () => run(index);
    status("Ready");
    return { restart: restart.onclick, pause };
  }

  async function start({ controls = true, seconds = 5 } = {}) {
    const config = window.WALKTHROUGH;
    const parallel = config.mode === "parallel";
    const views = render(config, controls);
    const caption = document.querySelector("[data-caption]");
    const count = Math.max(...views.map((view) => view.screens.length));
    if (parallel && controls) {
      const scenarios = views.map((view) => scenario(view, seconds));
      const play = () => scenarios.forEach((s) => s.restart());
      const pause = () => scenarios.forEach((s) => s.pause());
      document.querySelector('[data-act="Run all"]').onclick = play;
      document.querySelector('[data-act="Pause all"]').onclick = pause;
      caption.textContent = `${views.length} parallel scenarios`;
      window.walkthrough = { count, views, play, pause };
      return count;
    }
    let index = 0;
    let playing = false;
    let timer;
    // Runs one screen at a time, so quick clicks cannot mix two screens.
    let queue = Promise.resolve();

    async function run(target) {
      if (index !== target) return;
      await Promise.all(views.map(async (view) => {
        const screen = view.screens[target];
        // In the recording, leave completed scenarios on their last screen.
        if (!screen) return;
        if (parallel) report(view, target, "");
        try {
          await runStep(view, screen, controls);
        } catch (error) {
          throw new Error(`${view.name} (${screen.caption}): ${error.message ?? error}`);
        }
      }));
    }

    function show(next) {
      clearTimeout(timer);
      const target = ((next % count) + count) % count;
      index = target;
      const title = parallel
        ? `Parallel scenarios \u00b7 Step ${target + 1} / ${count}`
        : config.screens[target].caption;
      caption.textContent = controls ? `${target + 1} / ${count}   ${title}` : title;
      const result = queue.then(() => run(target));
      queue = result.catch((error) => {
        caption.textContent = `${title}: ${error.message}`;
        setPlaying(false);
      });
      return result.then(() => {
        if (playing && index === target)
          timer = setTimeout(
            () => show(target + 1).catch(console.error),
            (config.screens[target].seconds ?? seconds) * 1000
          );
        return title;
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

    setPlaying(false);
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

  start.recordingSize = () => {
    const config = window.WALKTHROUGH;
    const specs = viewSpecs(config);
    const labels = config.mode === "parallel" || config.mode === "responsive";
    const even = (n) => n + (n % 2);
    return {
      width: even(specs.reduce((sum, v) => sum + v.width, 0) + 30 * (specs.length + 1)),
      height: even((config.height ?? 900) + 100 + (labels ? 48 : 0)),
    };
  };
  window.startWalkthrough = start;
})();
