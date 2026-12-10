"use strict";

const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const activeMotions = new Map();
const activatedPanels = new WeakSet();

function playEntry(element, {distance = 12, duration = 520, delay = 0} = {}) {
  activeMotions.get(element)?.cancel();
  if (motionPreference.matches || typeof element.animate !== "function" || element.contains(document.activeElement)) return;
  const animation = element.animate([
    {opacity: 0, transform: "translateY(" + distance + "px)"},
    {opacity: 1, transform: "none"}
  ], {duration, delay, easing: "cubic-bezier(.22,.61,.36,1)", fill: "backwards"});
  activeMotions.set(element, animation);
  const release = () => {
    if (activeMotions.get(element) === animation) activeMotions.delete(element);
  };
  animation.addEventListener("finish", release, {once: true});
  animation.addEventListener("cancel", release, {once: true});
}

motionPreference.addEventListener("change", () => {
  if (motionPreference.matches) {
    activeMotions.forEach(animation => animation.cancel());
    activeMotions.clear();
  }
});
document.addEventListener("focusin", event => {
  activeMotions.forEach((animation, element) => {
    if (element.contains(event.target)) animation.finish();
  });
});

function setupHeroPlayback() {
  const videos = [...document.querySelectorAll(".hero-video-grid video")];
  const control = document.getElementById("hero-playback");
  let wantsPlayback = true;
  let playing = false;
  let position = 0;
  let generation = 0;

  function updateControl() {
    control.textContent = wantsPlayback ? "Pause videos" : "Play videos";
    control.toggleAttribute("data-paused", !wantsPlayback);
  }

  function commonTime() {
    const unfinished = videos.filter(video => !video.ended && video.currentTime < (video.duration || Infinity) - .0001);
    return unfinished.length ? Math.min(...unfinished.map(video => video.currentTime)) : 0;
  }

  function hold(time) {
    position = time;
    playing = false;
    generation++;
    videos.forEach(video => {
      video.pause();
      if (!Number.isFinite(video.duration)) return;
      const target = Math.min(position, video.duration);
      if (Math.abs(video.currentTime - target) > .04) video.currentTime = target;
    });
  }

  function pause() {
    wantsPlayback = false;
    hold(commonTime());
    updateControl();
  }

  function playWhenReady() {
    if (!wantsPlayback || playing || document.hidden) return;
    const unfinished = videos.filter(video => !Number.isFinite(video.duration) || position < video.duration - .0001);
    const buffered = unfinished.every(video => {
      if (video.seeking || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return false;
      const needed = Math.min(video.currentTime + .6, video.duration - .04);
      for (let i = 0; i < video.buffered.length; i++) {
        if (video.buffered.start(i) <= video.currentTime + .04 && video.buffered.end(i) >= needed) return true;
      }
      return false;
    });
    if (!unfinished.length || !buffered) return;
    playing = true;
    const attempt = ++generation;
    Promise.all(unfinished.map(video => video.play())).catch(() => {
      if (attempt === generation) pause();
    });
  }

  function keepTogether() {
    if (!playing) return;
    const time = commonTime();
    // Finished clips hold their last frame, even when the longer clips resume.
    if (videos.every(video => video.ended) ||
        videos.some(video => video.currentTime - Math.min(time, video.duration) > .16)) {
      hold(time);
      playWhenReady();
    }
  }

  videos.forEach(video => {
    video.addEventListener("canplay", playWhenReady);
    video.addEventListener("progress", playWhenReady);
    video.addEventListener("seeked", playWhenReady);
    video.addEventListener("timeupdate", keepTogether);
    video.addEventListener("ended", keepTogether);
    video.addEventListener("waiting", () => {
      if (playing && !video.ended && video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) {
        hold(commonTime());
        playWhenReady();
      }
    });
    video.addEventListener("error", pause);
  });
  control.addEventListener("click", () => {
    if (wantsPlayback) {
      pause();
    } else {
      if (videos.some(video => video.error)) {
        position = 0;
        videos.forEach(video => video.load());
      }
      wantsPlayback = true;
      updateControl();
      playWhenReady();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) hold(commonTime());
    else playWhenReady();
  });
  control.hidden = false;
  playWhenReady();
}
setupHeroPlayback();

document.querySelectorAll("[data-layout-select]").forEach(select => {
  const gallery = document.getElementById(select.getAttribute("aria-controls"));
  function showConfiguration() {
    gallery.querySelectorAll("[data-condition]").forEach(group => {
      group.hidden = group.dataset.condition !== select.value;
      if (group.hidden) group.querySelectorAll("video").forEach(video => video.pause());
    });
    gallery.classList.toggle("single-execution", select.value === "reference");
  }
  select.addEventListener("change", showConfiguration);
  showConfiguration();
});

document.querySelectorAll("[data-tabs]").forEach(list => {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  function activate(selected, focus = false) {
    const changed = selected.getAttribute("aria-selected") !== "true";
    tabs.forEach(tab => {
      const active = tab === selected;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
      if (!active) {
        panel.querySelectorAll("video").forEach(video => video.pause());
        activeMotions.forEach((animation, element) => {
          if (panel.contains(element)) animation.cancel();
        });
      }
      if (active && changed) {
        activatedPanels.add(panel);
        playEntry(panel, {distance: 6, duration: 240});
      }
    });
    if (focus) selected.focus();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activate(tab));
    tab.addEventListener("keydown", event => {
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      if (next !== undefined) {
        event.preventDefault();
        activate(tabs[next], true);
      }
    });
  });
});
const manualVideos = document.querySelectorAll("video[controls]");
if (typeof IntersectionObserver === "function") {
  const mediaObserver = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting) target.pause();
    });
  }, {threshold: .15});
  manualVideos.forEach(video => mediaObserver.observe(video));
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) manualVideos.forEach(video => video.pause());
});

const imageDialog = document.getElementById("image-dialog");
const enlargedImage = document.getElementById("dialog-image");
document.querySelectorAll("[data-zoom]").forEach(button => button.addEventListener("click", () => {
  enlargedImage.src = button.dataset.zoom;
  enlargedImage.alt = button.querySelector("img")?.alt || "Research figure";
  document.getElementById("dialog-caption").textContent = button.dataset.caption || enlargedImage.alt;
  imageDialog.showModal();
}));
document.getElementById("close-image").addEventListener("click", () => imageDialog.close());
imageDialog.addEventListener("click", event => {
  if (event.target === imageDialog) {
    const box = imageDialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) imageDialog.close();
  }
});

function makeTable(caption, columns, names, rows, decimalPlaces = 1) {
  const table = document.createElement("table");
  const title = document.createElement("caption");
  title.textContent = caption;
  table.append(title);
  const thead = table.createTHead();
  const header = thead.insertRow();
  ["Method", ...columns].forEach(label => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = label;
    header.append(th);
  });
  const tbody = table.createTBody();
  names.forEach((name, index) => {
    const tr = tbody.insertRow();
    if (name === "Ours") tr.className = "ours-row";
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = name;
    tr.append(th);
    rows[index].forEach(value => {
      const td = tr.insertCell();
      td.textContent = Number(value).toFixed(decimalPlaces);
    });
  });
  return table;
}
fetch("results.json").then(response => {
  if (!response.ok) throw new Error("Result data request failed");
  return response.json();
}).then(data => {
  Object.entries(data.benchmarks).forEach(([key, benchmark]) => {
    document.querySelector(`[data-result-table="${key}"]`).append(makeTable(benchmark.name + " · task success (%)", benchmark.columns, data.methods, benchmark.rows));
    document.querySelector(`[data-protocol="${key}"]`).textContent = benchmark.protocol;
  });
  document.getElementById("ablation-table").append(makeTable("LIBERO-Long · complete-task success (%)", ["Task 4", "Task 7", "Task 8", "Average"], data.ablations.variants, data.ablations.per_task.map((row,i) => [...row,data.ablations.success[i]])));
  document.getElementById("stage-table").append(makeTable("Independent stage continuation success (%)", data.stages.names, ["Without preplay", "Ours"], [data.stages.without_preplay,data.stages.ours], 0));
}).catch(() => {
  document.querySelectorAll("[data-result-table], #ablation-table, #stage-table").forEach(container => {
    const link = document.createElement("a");
    link.href = "results.json";
    link.textContent = "Open the reported result data";
    container.append(link);
  });
});

document.getElementById("copy-citation").addEventListener("click", async () => {
  const text = document.getElementById("citation-text").textContent;
  const status = document.getElementById("copy-status");
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = "BibTeX copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById("citation-text"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = "Citation selected. Use your browser's copy command.";
  }
});

// Animate visible content once; content is never hidden while waiting for JS.
if (typeof IntersectionObserver === "function") {
  const entrances = new Map();
  document.querySelectorAll([
    ".hero-video-grid", ".headline-results", ".section-heading",
    ".task-panel:not([hidden]) .demo-grid",
    ".result-panel:not([hidden]) .result-feature",
    ".method-section > .section-shell > .paper-figure",
    ".representation-grid", ".analysis-panel", ".attention-block",
    ".download-row", ".citation-box"
  ].join(",")).forEach(element => entrances.set(element, 0));
  document.querySelectorAll(".hero > h1, .paper-subtitle, .authors, .affiliation, .resource-links")
    .forEach((element, index) => entrances.set(element, index * 50));
  document.querySelectorAll(".idea-steps article")
    .forEach((element, index) => entrances.set(element, index * 70));
  const entranceObserver = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting) return;
      entranceObserver.unobserve(target);
      const panel = target.closest('[role="tabpanel"]');
      if (panel && activatedPanels.has(panel)) return;
      playEntry(target, {delay: entrances.get(target)});
    });
  }, {threshold: .08, rootMargin: "0px 0px -24px 0px"});
  entrances.forEach((delay, element) => entranceObserver.observe(element));
}
