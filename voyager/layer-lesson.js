(function () {
  "use strict";
  const routes = { penguin: [3, 5, 6, 9, 12], puffin: [2, 7, 10, 12] };
  const names = { penguin: "Penguin", puffin: "Puffin" };
  const fixed = [3, 4, 6, 8, 12];
  const modes = ["final", "fixed", "dynamic"];
  // Crop inside the paper figure's contrasting borders, leaving only the photographs.
  function portrait(bird) {
    return bird === "penguin" ? "20 54 88 88" : "126 54 88 88";
  }
  function photo(bird, x, y, size) {
    return (
      '<svg class="lesson-photo" x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="' +
      portrait(bird) +
      '" overflow="hidden"><image href="assets/method.webp" width="1137" height="385"/></svg>'
    );
  }
  function text(x, y, label, size, cls = "", anchor = "middle") {
    return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + anchor + '" class="' + cls + '">' + label + "</text>";
  }
  function box(x, y, w, h, label, cls, size) {
    const tone = cls.includes("chosen") ? "lesson-important" : cls.startsWith("lesson-box") ? "" : "lesson-secondary";
    return (
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="6" class="' +
      cls +
      '"/>' +
      text(x + w / 2, y + h / 2 + size * 0.34, label, size, tone)
    );
  }
  function diagram(mode, bird) {
    const active = mode === "final" ? [12] : mode === "fixed" ? fixed : routes[bird];
    const prefix = "lesson-" + mode + "-";
    const paths = [];
    let nodes = "",
      wires = "";
    function wire(name, d, type, replay) {
      const id = prefix + name;
      paths.push('<path id="' + id + '" d="' + d + '"/>');
      const arrow = type === "selected" || type === "choice" ? "active" : type === "unused" ? "unused" : "arrow";
      wires += '<use href="#' + id + '" class="lesson-wire ' + type + '" marker-end="url(#' + prefix + arrow + ')"/>';
      if (replay) wires += '<use href="#' + id + '" class="lesson-pulse"/>';
    }
    // Input feeds layer 1 through the gap between the two headings.
    wire("image", "M62 64V70Q62 74 66 74H107Q112 74 112 79V98Q112 103 107 103H62V110", "", true);
    for (let i = 1; i <= 12; i++) {
      const y = 111 + (i - 1) * 22;
      const on = active.includes(i);
      if (i < 12) wire("depth-" + i, "M62 " + (y + 18) + "V" + (y + 22), "depth");
      wire("score-" + i, "M104 " + (y + 9) + "H127", on ? "selected" : "unused", on);
      if (on) wire("fuse-" + i, "M164 " + (y + 9) + "C187 " + (y + 9) + " 188 263 214 263", "selected", true);
      nodes += box(20, y, 84, 18, "Layer " + i, on ? "lesson-node chosen" : "lesson-node", 14);
      nodes += box(129, y, 35, 18, "S" + i, on ? "lesson-score chosen" : "lesson-score", 14);
      if (mode === "dynamic") wire("pool-tap-" + i, "M20 " + (y + 9) + "H10", "feature");
    }
    if (mode === "dynamic") {
      // Taps from all frozen features feed a single mean, separate from the score bank.
      wire("pool", "M10 362V16Q10 3 23 3H262Q275 3 275 16V110", "feature", true);
      nodes += box(214, 111, 122, 34, "Mean features", "lesson-box", 15);
      wire("gate", "M275 145V163", "feature", true);
      nodes += box(214, 164, 122, 35, "Router Gθ", "lesson-box router", 16);
      wire("choice", "M275 199V240", "choice", true);
      nodes += text(285, 224, "Choose", 13, "lesson-important", "start");
    } else {
      nodes += text(275, 158, mode === "final" ? "No fusion" : "Fixed subset", 15);
      nodes += text(275, 180, mode === "final" ? "One score" : "Same for both birds", 13, "lesson-secondary");
    }
    nodes += box(214, 241, 122, 44, mode === "final" ? "Read S12" : mode === "fixed" ? "Fixed mean" : "Expert mean", "lesson-box fusion", 16);
    wire("out", "M275 285V337", "selected", true);
    nodes += box(214, 338, 122, 33, "OOD score", "lesson-box", 16);
    function arrow(id, color, width) {
      return (
        '<marker id="' +
        prefix +
        id +
        '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="' +
        width +
        '" markerHeight="' +
        width +
        '" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10Z" fill="' +
        color +
        '"/></marker>'
      );
    }
    // Every animated pulse shares its underlying SVG path with the static connector.
    const defs =
      "<defs>" +
      arrow("arrow", "#8095a3", 4) +
      arrow("active", "#146453", 6) +
      arrow("unused", "#c7d1d6", 4) +
      '<clipPath id="' +
      prefix +
      'crop"><circle cx="62" cy="37" r="26"/></clipPath>' +
      paths.join("") +
      "</defs>";
    return (
      '<svg class="lesson-wiring" viewBox="0 0 354 380" role="img" aria-label="' +
      mode +
      " structure for the " +
      bird +
      ". Selected layers " +
      active.join(", ") +
      '.">' +
      defs +
      '<g clip-path="url(#' +
      prefix +
      'crop)">' +
      photo(bird, 36, 11, 52) +
      "</g>" +
      text(108, 33, names[bird] + " input", 16, "", "start") +
      text(108, 53, "Frozen CLIP", 14, "lesson-secondary", "start") +
      text(62, 94, "Backbone", 15) +
      text(146, 94, "Scores", 15) +
      wires +
      nodes +
      "</svg>"
    );
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { diagram, photo };
    return;
  }
  const root = document.querySelector("#layer-lesson");
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const replay = $("#lesson-replay");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const radios = root.querySelectorAll('input[name="lesson-input"]');
  const tabs = root.querySelectorAll("[data-lesson-view]");
  const methodCopy = {
    final: "Only the score from layer 12 reaches the output.",
    fixed: "Every image uses the average of the same five scores.",
    dynamic: "The router chooses which layer scores to average for this image.",
  };
  modes.forEach((mode) => {
    $('[data-lesson-method="' + mode + '"] .lesson-method-copy').textContent = methodCopy[mode];
  });
  let timer;
  function trace(duration = 0) {
    clearTimeout(timer);
    const active = duration > 0 && !reduced.matches;
    root.classList.toggle("is-tracing", active);
    replay.textContent = active ? "Stop tracing" : "Trace the paths";
    if (active) timer = setTimeout(() => trace(), duration);
  }
  function update() {
    const bird = $('input[name="lesson-input"]:checked').value;
    const selected = routes[bird].join(", ");
    modes.forEach((mode) => {
      $("#lesson-" + mode).innerHTML = diagram(mode, bird);
    });
    $("#lesson-dynamic-layers").textContent = "Layers " + selected + ".";
    $("#lesson-context").textContent = bird === "penguin" ? "The penguin is a known class (ID)." : "The puffin is an outlier (OOD).";
    $("#lesson-finding").textContent = "Only Voyager changes its route. " + names[bird] + " scores come from layers " + selected + ".";
    trace();
  }
  radios.forEach((input) => {
    input.closest("label").querySelector("svg svg").setAttribute("viewBox", portrait(input.value));
    input.addEventListener("change", () => {
      update();
      trace(1800);
    });
  });
  tabs.forEach((button) => {
    button.addEventListener("click", () => {
      root.dataset.view = button.dataset.lessonView;
      tabs.forEach((tab) => tab.setAttribute("aria-pressed", String(tab === button)));
      trace(1800);
    });
  });
  function motion() {
    replay.hidden = reduced.matches;
    trace();
  }
  reduced.addEventListener("change", motion);
  replay.addEventListener("click", () => trace(root.classList.contains("is-tracing") ? 0 : 3500));
  $("#lesson-inputs").disabled = false;
  root.classList.add("has-lesson-js");
  motion();
  update();
})();
