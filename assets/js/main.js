// LeanRetarget project page: the opening cases, the task player and its wall, the BibTeX copy button.
(function () {
  "use strict";

  const data = window.LR;
  const MEDIA = "assets/media/tasks/";
  const present = new Set(window.LR_MEDIA);
  const $ = (id) => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  const tasks = data.datasets.flatMap((dataset) =>
    dataset.tasks.map(function ([sequence, flags, title], i) {
      const number = String(i + 1).padStart(2, "0");
      return {
        key: dataset.key + "-" + number,
        directory: dataset.key + "/" + encodeURIComponent(sequence), // on the benchmark's page
        dataset: dataset.name,
        number: number,
        sequence: sequence,
        title: title || "Task " + number,
        attributes: Array.from(flags, (flag) => data.attributes[flag]),
      };
    }),
  );

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const taskAt = (key) => tasks.find((task) => task.key === key);
  const has = (task, role) => present.has(task.key + "." + role);
  // The clip of a task: { video, start: its first frame, still: a telling one }, or null if not there yet.
  function clipOf(task, role) {
    const path = role === "human" ? data.humans + "/" + task.directory : MEDIA + task.key + "." + role;
    if (role === "human") return { video: path + ".mp4", start: path + ".start.jpg", still: path + ".jpg" };
    return has(task, role) ? { video: path + ".mp4", start: path + ".jpg", still: path + ".thumb.jpg" } : null;
  }

  // ---- Clips ------------------------------------------------------------------------------------
  // Clips are fetched whole and played from memory: a pair is buffered before it starts, and seeking
  // works on servers without byte-range support (python3 -m http.server).

  const fetched = new Map(); // address -> promise of its object URL
  const pinned = new Set(); // addresses never forgotten: the opening cases
  const KEEP = 8;

  function fetchClip(address) {
    if (!fetched.has(address)) {
      const clip = fetch(address)
        .then(function (response) {
          if (!response.ok) throw new Error(response.status + " " + address);
          return response.blob();
        })
        .then((blob) => URL.createObjectURL(blob));
      clip.catch(() => fetched.delete(address));
      fetched.set(address, clip);
    }
    return fetched.get(address);
  }

  function forgetOldClips(keep) {
    let extra = Array.from(fetched.keys()).filter((address) => !pinned.has(address)).length - KEEP;
    for (const [address, clip] of fetched) {
      if (extra <= 0) break;
      if (pinned.has(address) || keep.includes(address)) continue;
      fetched.delete(address);
      clip.then(URL.revokeObjectURL, function () {});
      extra--;
    }
  }

  function prefetch(sources) {
    sources.forEach(function (source) {
      if (source) fetchClip(source.video).catch(function () {});
    });
  }

  // The clips of a task have the same camera and frame count, so they play as one: the first keeps
  // the time and the other follows it. A clip that is not there yet leaves its pane empty.
  // may() says whether the pair may play now; onEnd runs when it has played through.
  function createPair(human, robot, may, onEnd) {
    let clips = []; // the videos whose clip exists
    let addresses = [];
    let started = false;
    let version = 0;
    let from = 0; // where to begin, when seek() came before the clips

    const pair = {
      get duration() {
        return clips.length && Number.isFinite(clips[0].duration) ? clips[0].duration : 0;
      },
      get time() {
        return clips.length ? Math.min(clips[0].currentTime, pair.duration) : 0;
      },
      // Show the first frames of the human's and the robot's clip; start() fetches the clips.
      show: function (sources) {
        version++;
        started = false;
        from = 0;
        clips = [];
        addresses = [];
        [human, robot].forEach(function (video, i) {
          const source = sources[i];
          video.pause();
          video.removeAttribute("src");
          video.load();
          video.parentElement.classList.toggle("is-empty", !source);
          if (!source) return video.removeAttribute("poster");
          video.poster = source.start;
          clips.push(video);
          addresses.push(source.video);
        });
      },
      start: function () {
        if (started) return;
        started = true;
        const mine = version;
        Promise.all(addresses.map(fetchClip))
          .catch(() => addresses) // e.g. opened from disk: let the browser stream them
          .then(function (sources) {
            if (mine !== version) return;
            clips.forEach(function (video, i) {
              video.src = sources[i];
              if (from) video.currentTime = from; // kept by the browser until the clip has loaded
            });
            forgetOldClips(addresses);
          });
      },
      // Play or pause, according to may().
      update: function () {
        const ready = clips.length > 0 && clips.every((video) => video.readyState >= 3);
        if (!(ready && may())) return clips.forEach((video) => video.pause());
        if (!clips[0].paused) return;
        clips.forEach(function (video) {
          video.currentTime = clips[0].currentTime;
          video.play().catch(function () {});
        });
      },
      seek: function (time) {
        from = time;
        clips.forEach(function (video) {
          video.pause();
          if (video.readyState > 0) video.currentTime = time;
        });
      },
    };

    [human, robot].forEach(function (video) {
      video.addEventListener("canplay", pair.update);
      video.addEventListener("ended", function () {
        if (video === clips[0]) onEnd();
      });
    });
    // If the second clip stalls or drifts, bring it back to the first one's time.
    human.addEventListener("timeupdate", function () {
      if (clips.length === 2 && !human.paused && Math.abs(robot.currentTime - human.currentTime) > 0.12)
        robot.currentTime = human.currentTime;
    });
    return pair;
  }

  // The same task as two 3D scenes, with the interface of a pair of clips. The robot's pane stays empty
  // until its track is there.
  function createScenes(panes, may, onEnd, onChange) {
    let views = [];
    let shown = null; // the task and robot, once show() was called
    let started = false;
    let version = 0;
    let time = 0;
    let last = null; // time stamp of the previous frame while playing
    let request = 0; // the next frame, while playing

    function say(text) {
      panes.forEach(function (pane) {
        pane.querySelector(".pane-status").textContent = pane.classList.contains("no-scene") ? "" : text;
      });
    }
    function frame(now) {
      time += Math.max(now - last, 0) / 1000;
      last = now;
      if (time >= scenes.duration) {
        stop();
        return onEnd();
      }
      views.forEach((view) => view.seek(time));
      request = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(request);
      last = null;
    }

    const scenes = {
      get duration() {
        return views.length ? views[0].duration : 0;
      },
      get time() {
        return time;
      },
      show: function (task, robotKey) {
        scenes.close();
        shown = { task: task, robot: data.robots.find((entry) => entry.key === robotKey) };
        panes[1].classList.toggle("no-scene", !has(task, robotKey + ".track"));
      },
      start: function () {
        if (started || !shown) return;
        started = true;
        const mine = version;
        const { task, robot } = shown;
        say("Loading 3D");
        import("./player3d.js")
          .then(function (module) {
            const jobs = [module.openScene(panes[0].querySelector(".scene"), data.scenes, task.directory, null)];
            if (has(task, robot.key + ".track"))
              jobs.push(
                module.openScene(panes[1].querySelector(".scene"), data.scenes, task.directory, {
                  track: MEDIA + task.key + "." + robot.key + ".track",
                  robot: robot.model,
                }),
              );
            return Promise.allSettled(jobs).then(function (results) {
              const opened = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
              const failed = results.find((result) => result.status === "rejected");
              if (mine !== version || failed) opened.forEach((view) => view.dispose());
              if (mine !== version) return;
              if (failed) throw failed.reason;
              views = opened;
              module.linkViews(views);
              views.forEach((view) => view.seek(time));
              say("");
              onChange();
            });
          })
          .catch(function (error) {
            console.error(error);
            if (mine === version) say("3D is not available");
          });
      },
      update: function () {
        const run = views.length > 0 && may();
        if (run && last === null) {
          last = performance.now();
          request = requestAnimationFrame(frame);
        } else if (!run) stop();
      },
      seek: function (to) {
        time = to;
        views.forEach((view) => view.seek(time));
      },
      // Free the GPU: a page may hold only a few WebGL contexts.
      close: function () {
        version++;
        started = false;
        shown = null;
        stop();
        time = 0;
        views.forEach((view) => view.dispose());
        views = [];
        say("");
      },
    };
    return scenes;
  }

  function onScreen(node, change) {
    new IntersectionObserver((entries) => change(entries[entries.length - 1].isIntersecting), { threshold: 0.25 }).observe(node);
  }

  function setPlayButton(button, on) {
    button.classList.toggle("is-playing", on);
    button.setAttribute("aria-label", on ? "Pause" : "Play");
  }

  // ---- Opening cases ----------------------------------------------------------------------------
  // The current case in the middle, its neighbours turned towards it at the sides. A case that has
  // played through hands over to the next.

  (function () {
    const robotEntry = data.robots[0];
    const slides = $("slides");
    const names = $("case-names");
    const playButton = $("cases-play");
    let at = 0;
    let wanted = !reducedMotion;
    let visible = false;

    const cases = data.cases.map(function (key, index) {
      const task = taskAt(key);
      const node = el("div", "slide");
      const [human, robot] = [
        ["Human", "Human demonstration: "],
        [robotEntry.name, "Robot rollout: "],
      ].map(function ([label, description]) {
        const pane = el("figure", "pane");
        const video = el("video");
        video.muted = true;
        video.playsInline = true;
        video.setAttribute("aria-label", description + task.title);
        pane.append(video, el("figcaption", "", label));
        node.append(pane);
        return video;
      });
      node.addEventListener("click", function () {
        if (index !== at) go(index);
      });
      slides.append(node);

      const name = el("button", "", task.title);
      name.type = "button";
      name.addEventListener("click", function () {
        wanted = true;
        go(index);
      });
      const item = el("li");
      item.append(name);
      names.append(item);

      const sources = ["human", "robot"].map(function (role) {
        const path = "assets/media/cases/" + key + "." + role;
        pinned.add(path + ".mp4");
        return { video: path + ".mp4", start: path + ".jpg" };
      });
      const pair = createPair(
        human,
        robot,
        () => wanted && visible && index === at,
        () => go(at + 1),
      );
      pair.show(sources);
      return { sources: sources, node: node, name: name, pair: pair };
    });

    function update() {
      setPlayButton(playButton, wanted);
      if (visible) {
        cases[at].pair.start();
        prefetch(cases[(at + 1) % cases.length].sources);
      }
      cases.forEach((entry) => entry.pair.update());
    }

    function go(index) {
      cases[at].pair.seek(0);
      cases[at].name.style.setProperty("--progress", 0);
      at = (index + cases.length) % cases.length;
      cases[at].pair.seek(0);
      cases.forEach(function (entry, i) {
        // Offsets wrap around: the first and the last case are neighbours.
        let offset = (i - at + cases.length) % cases.length;
        if (offset > cases.length / 2) offset -= cases.length;
        entry.node.dataset.pos = Math.max(-2, Math.min(2, offset));
        entry.node.setAttribute("aria-hidden", i === at ? "false" : "true");
        entry.name.setAttribute("aria-current", i === at ? "true" : "false");
      });
      update();
    }

    playButton.addEventListener("click", function () {
      wanted = !wanted;
      update();
    });
    $("cases").addEventListener("keydown", function (event) {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      go(at + step);
      if (names.contains(document.activeElement)) cases[at].name.focus();
    });

    // Touch: a mostly horizontal drag turns to the next case.
    let from = null;
    slides.addEventListener("pointerdown", function (event) {
      from = event.pointerType === "mouse" ? null : event;
    });
    slides.addEventListener("pointercancel", () => (from = null));
    slides.addEventListener("pointerup", function (event) {
      if (!from) return;
      const dx = event.clientX - from.clientX;
      const dy = event.clientY - from.clientY;
      from = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(at + (dx < 0 ? 1 : -1));
    });

    (function tick() {
      const pair = cases[at].pair;
      cases[at].name.style.setProperty("--progress", pair.duration ? pair.time / pair.duration : 0);
      requestAnimationFrame(tick);
    })();
    onScreen(slides, function (now) {
      visible = now;
      update();
    });
    go(0);
  })();

  // ---- Loops of the story -----------------------------------------------------------------------
  // They play while on screen and are fetched shortly before. With reduced motion they wait for a click.

  // Like the cases they are fetched whole, so that step 2 can jump on any server.

  const loops = new Map(); // video -> promise that it has its clip
  function loadLoop(video) {
    if (!loops.has(video)) {
      const address = video.getAttribute("src");
      pinned.add(address);
      const loaded = fetchClip(address).then(
        (source) => (video.src = source),
        function () {}, // the browser streams the address it has
      );
      loops.set(video, loaded);
    }
    return loops.get(video);
  }
  document.querySelectorAll("video[data-loop]").forEach(function (video) {
    if (reducedMotion) {
      video.controls = !video.closest(".contrast");
      return;
    }
    let near = false;
    new IntersectionObserver(
      function (entries) {
        near = entries[entries.length - 1].isIntersecting;
        if (!near) return video.pause();
        loadLoop(video).then(function () {
          if (near) video.play().catch(function () {});
        });
      },
      { rootMargin: "100px" },
    ).observe(video);
  });

  // Step 2: its clip shows the direct commands, then from SWITCH s the optimised ones (page_clips.py).
  (function () {
    const SWITCH = 3;
    const commands = $("commands");
    const clip = $("commands-clip");
    const show = () => press(commands, clip.currentTime < SWITCH ? "direct" : "optimized");
    clip.addEventListener("timeupdate", show);
    clip.addEventListener("seeked", show);
    commands.addEventListener("click", function (event) {
      const button = event.target.closest("button");
      if (!button) return;
      press(commands, button.value);
      loadLoop(clip).then(function () {
        clip.currentTime = button.value === "direct" ? 0.3 : SWITCH + 0.6; // past the fade, and once it has caught up
        if (!reducedMotion) clip.play().catch(function () {});
      });
    });
    press(commands, "direct");
  })();

  // ---- Task player ------------------------------------------------------------------------------

  const stage = $("stage");
  const screen = $("screen");
  const playButton = $("stage-play");
  const scrub = $("stage-scrub");
  const clock = $("stage-clock");
  const cells = new Map(); // task key -> its button on the wall

  let robotKey = data.robots[0].key;
  let current = tasks[0];
  let wanted = !reducedMotion; // what the visitor asked for
  let visible = false;
  let scrubbing = false;

  function playNext() {
    const next = nextTask();
    if (next !== current) return select(next);
    shown.seek(0);
    shown.update();
  }
  const mayPlay = () => wanted && visible && !scrubbing;
  const clips = createPair($("stage-human"), $("stage-robot"), () => mayPlay() && shown === clips, playNext);
  const scenes = createScenes(Array.from(screen.querySelectorAll(".pane")), mayPlay, playNext, updatePlayer);
  let shown = clips; // the clips or the 3D scenes

  const pairOf = (task) => [clipOf(task, "human"), clipOf(task, robotKey)];

  // The next task with a rollout of the shown robot, in the wall's order; any task while there is none.
  function nextTask() {
    const role = shown === scenes ? robotKey + ".track" : robotKey;
    const ready = tasks.filter((task) => has(task, role));
    const pool = ready.length ? ready : tasks;
    const at = tasks.indexOf(current);
    return pool.find((task) => tasks.indexOf(task) > at) || pool[0];
  }

  function showTime() {
    const total = shown.duration;
    const done = total ? shown.time / total : 0;
    if (!scrubbing) scrub.value = Math.round(done * 1000);
    clock.textContent = shown.time.toFixed(1) + " / " + total.toFixed(1) + " s";
    cells.get(current.key).style.setProperty("--progress", done);
  }

  function updatePlayer() {
    setPlayButton(playButton, wanted);
    if (visible) {
      shown.start(); // nothing is fetched before the player is reached
      if (shown === clips) prefetch(pairOf(nextTask()));
    }
    shown.update();
  }

  function showCurrent() {
    if (shown === scenes) scenes.show(current, robotKey);
    else clips.show(pairOf(current));
  }
  function load() {
    showCurrent();
    updatePlayer();
  }

  function select(task) {
    const before = cells.get(current.key);
    before.removeAttribute("aria-current");
    before.style.setProperty("--progress", 0);
    current = task;
    cells.get(task.key).setAttribute("aria-current", "true");
    $("task-title").textContent = task.title;
    $("task-detail").textContent = [task.dataset].concat(task.attributes).join(" · ");
    $("task-detail").title = task.sequence;
    load();
  }

  playButton.addEventListener("click", function () {
    wanted = !wanted;
    updatePlayer();
  });
  scrub.addEventListener("input", function () {
    scrubbing = true;
    shown.seek((scrub.value / 1000) * shown.duration);
  });
  scrub.addEventListener("change", function () {
    scrubbing = false;
    shown.update();
  });
  (function tick() {
    if (cells.size) showTime();
    requestAnimationFrame(tick);
  })();
  onScreen(screen, function (now) {
    visible = now;
    updatePlayer();
  });

  // ---- Switches: the robot, and how the pair is shown -------------------------------------------

  function press(group, value) {
    group.querySelectorAll("button").forEach(function (button) {
      button.setAttribute("aria-pressed", button.value === value ? "true" : "false");
    });
  }

  const robots = $("robots");
  robots.hidden = data.robots.length < 2;
  data.robots.forEach(function (entry) {
    const button = el("button", "", entry.name);
    button.type = "button";
    button.value = entry.key;
    robots.append(button);
  });
  function setRobot(key) {
    robotKey = key;
    press(robots, key);
    $("robot-name").textContent = data.robots.find((entry) => entry.key === key).name;
    drawThumbnails();
  }
  robots.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) return;
    setRobot(button.value);
    load();
  });

  const modes = $("modes");
  function setMode(mode) {
    stage.dataset.mode = mode;
    press(modes, mode);
    const next = mode === "3d" ? scenes : clips;
    if (next === shown) return;
    // The other view takes over at the same moment of the task.
    const time = shown.time;
    shown.seek(time);
    if (shown === scenes) scenes.close();
    shown = next;
    showCurrent();
    shown.seek(time);
    updatePlayer();
  }
  modes.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (button) setMode(button.value);
  });

  // Overlay: one frame with a divider to drag.
  const divider = $("divider");
  function setSplit(percent) {
    const value = Math.min(Math.max(percent, 5), 95);
    screen.style.setProperty("--split", value + "%");
    divider.setAttribute("aria-valuenow", Math.round(value));
  }
  function splitFromPointer(event) {
    const box = screen.getBoundingClientRect();
    setSplit(((event.clientX - box.left) / box.width) * 100);
  }
  screen.addEventListener("pointerdown", function (event) {
    if (stage.dataset.mode !== "overlay" || event.button !== 0) return;
    screen.setPointerCapture(event.pointerId);
    splitFromPointer(event);
  });
  screen.addEventListener("pointermove", function (event) {
    if (screen.hasPointerCapture(event.pointerId)) splitFromPointer(event);
  });
  divider.addEventListener("keydown", function (event) {
    const step = { ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 }[event.key];
    if (!step) return;
    event.preventDefault();
    setSplit(Number(divider.getAttribute("aria-valuenow")) + step);
  });

  // ---- Task wall --------------------------------------------------------------------------------
  // Every task, one row per dataset. A cell shows the rollout, or the demonstration until
  // the rollout is there. A task has an address: #taco-04.

  const wall = $("wall");
  data.datasets.forEach(function (dataset) {
    const row = el("li", "wall-row");
    const list = el("ul", "wall-cells");
    tasks
      .filter((task) => task.key.startsWith(dataset.key + "-"))
      .forEach(function (task) {
        const item = el("li");
        const button = el("button", "cell");
        button.type = "button";
        button.title = task.title;
        button.setAttribute("aria-label", task.dataset + " " + task.number + ": " + task.title);
        button.addEventListener("click", function () {
          wanted = true;
          select(task);
          history.replaceState(null, "", "#" + task.key);
          const top = screen.getBoundingClientRect().top;
          if (top < 0) window.scrollBy({ top: top - 24, behavior: reducedMotion ? "auto" : "smooth" });
        });
        cells.set(task.key, button);
        item.append(button);
        list.append(item);
      });
    row.append(el("h3", "wall-name", dataset.name), list);
    wall.append(row);
  });

  // The kinds of task: the others step back, and stay where they are.
  const filters = $("filters");
  [["", "All " + tasks.length]].concat(Object.values(data.attributes).map((kind) => [kind, kind])).forEach(function ([value, label]) {
    const button = el("button", "", label);
    button.type = "button";
    button.value = value;
    filters.append(button);
  });
  filters.addEventListener("click", function (event) {
    const button = event.target.closest("button");
    if (!button) return;
    press(filters, button.value);
    tasks.forEach((task) => cells.get(task.key).classList.toggle("is-other", button.value !== "" && !task.attributes.includes(button.value)));
  });
  press(filters, "");

  function drawThumbnails() {
    tasks.forEach(function (task) {
      const cell = cells.get(task.key);
      const image = el("img");
      image.src = (clipOf(task, robotKey) || clipOf(task, "human")).still;
      image.alt = "";
      image.loading = "lazy";
      cell.replaceChildren(image);
    });
  }

  const linked = taskAt(location.hash.slice(1));
  // The player starts in 3D, or with the clips where there is no WebGL. The overlay is the larger picture on
  // a phone, so narrow screens start with it.
  const webgl = Boolean(document.createElement("canvas").getContext("webgl2"));
  setMode(window.matchMedia("(max-width: 640px)").matches ? "overlay" : webgl ? "3d" : "split");
  setRobot(robotKey);
  select(linked || taskAt(data.first) || tasks[0]);
  if (linked) stage.scrollIntoView();
  window.addEventListener("hashchange", function () {
    const task = taskAt(location.hash.slice(1));
    if (!task) return;
    select(task);
    stage.scrollIntoView();
  });

  // ---- Citation ---------------------------------------------------------------------------------

  const copyButton = $("copy-bibtex");
  copyButton.addEventListener("click", function () {
    navigator.clipboard.writeText($("bibtex").textContent.trim() + "\n").then(function () {
      copyButton.textContent = "Copied";
      setTimeout(function () {
        copyButton.textContent = "Copy";
      }, 1600);
    });
  });
})();
