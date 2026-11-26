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

function loadVideos(container) {
  container.querySelectorAll("video[data-src]").forEach(video => {
    if (!video.getAttribute("src")) {
      video.src = video.dataset.src;
      video.preload = "metadata";
      video.load();
    }
  });
}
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
      if (active) {
        loadVideos(panel);
        if (changed) {
          activatedPanels.add(panel);
          playEntry(panel, {distance: 6, duration: 240});
        }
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
document.querySelectorAll("details").forEach(details => details.addEventListener("toggle", () => {
  if (details.open) loadVideos(details);
  else details.querySelectorAll("video").forEach(video => video.pause());
}));

const mediaObserver = new IntersectionObserver(entries => {
  entries.forEach(({target, isIntersecting}) => {
    if (isIntersecting) {
      if (target.dataset.src && !target.getAttribute("src")) {
        target.src = target.dataset.src;
        target.preload = "metadata";
        target.load();
      }
    }
    if (!isIntersecting) target.pause();
  });
}, {threshold: .15});
document.querySelectorAll("video").forEach(video => mediaObserver.observe(video));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) document.querySelectorAll("video").forEach(video => video.pause());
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

function makeTable(caption, columns, names, rows) {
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
      td.textContent = Number(value).toFixed(1);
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
  document.getElementById("stage-table").append(makeTable("Independent stage continuation success (%)", data.stages.names, ["Without preplay", "Ours"], [data.stages.without_preplay,data.stages.ours]));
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
    ".hero-sequence-grid", ".headline-results", ".section-heading",
    ".task-panel:not([hidden]) .demo-grid",
    ".result-panel:not([hidden]) .result-feature",
    ".configuration-block .subsection-heading",
    ".configuration-block [role=tabpanel]:not([hidden])",
    ".failure-analysis", ".method-section > .section-shell > .paper-figure",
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
