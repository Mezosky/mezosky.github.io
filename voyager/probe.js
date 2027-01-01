(() => {
  "use strict";
  const root = document.getElementById("demo");
  const $ = (s) => root.querySelector(s);
  const panel = $("#probe-view");
  const toggle = $("#probe-toggle");
  const wipe = $(".probe-wipe");
  const split = $("#probe-split");
  const canvas = $("#probe-overlay");
  const ctx = canvas.getContext("2d");
  const cases = JSON.parse(document.getElementById("hero-example-data").textContent);
  const stories = {
    "routing-win": "The last layer accepts these flowers. Layers 8–10 pull the score down enough for Voyager to reject them.",
    "id-rescue": "This folding chair is an ImageNet class. The last layer rejects the photo, but layers 7–10 help Voyager recognize it as familiar.",
    "texture-win": "The last layer accepts this honeycomb. Layers 9–11 tip the decision toward rejection.",
    failure: "The photo comes from Places, yet lionfish is also an ImageNet class. Both detectors accept this outlier.",
  };
  const cache = new Map();
  let chosen,
    current,
    version = 0;
  const signed = (n) => (n < 0 ? "−" : "+") + Math.abs(n * 1e6).toFixed(2);
  const nameFor = (n) => (n === 0 ? "Voyager" : n === 12 ? "Last layer" : "Layer " + n);
  const size = 224,
    windowSize = 48,
    stride = 4,
    outputs = 13;
  const windows = (size - windowSize) / stride + 1;

  async function load(item) {
    if (cache.has(item.id)) return cache.get(item.id);
    const base = "demo/examples/" + item.id;
    const img = new Image();
    img.src = item.image;
    const [trace, buffer] = await Promise.all([
      fetch(base + ".json").then((r) => r.json()),
      fetch(base + "-blur.bin").then((r) => r.arrayBuffer()),
      img.decode(),
    ]);
    // Each window stores the re-routed score followed by GL-MCM layers 1 to 12.
    if (buffer.byteLength !== windows * windows * outputs * 4 || trace.example_name !== item.id) throw Error("Incomplete trace");
    const view = new DataView(buffer);
    const samples = new Float32Array(windows * windows * outputs);
    for (let i = 0; i < samples.length; i++) samples[i] = view.getFloat32(i * 4, true);
    const run = { trace, samples, maps: new Map() };
    cache.set(item.id, run);
    return run;
  }

  // Aggregate the score changes with 2D difference arrays at native crop resolution.
  function measure(run, layer) {
    if (run.maps.has(layer)) return run.maps.get(layer);
    const { trace, samples } = run;
    const ref = layer === 0 ? trace : layer === 12 ? trace.baseline : trace.layers[layer - 1];
    const pitch = size + 1;
    const sum = new Float64Array(pitch * pitch),
      count = new Int32Array(pitch * pitch);
    function add(array, i, v) {
      array[i] += v;
      array[i + windowSize] -= v;
      array[i + pitch * windowSize] -= v;
      array[i + pitch * windowSize + windowSize] += v;
    }
    let flips = 0;
    for (let k = 0; k < windows * windows; k++) {
      const index = stride * (Math.floor(k / windows) * pitch + (k % windows));
      const score = samples[k * outputs + layer];
      if ((layer === 0 || layer === 12) && score >= ref.threshold !== ref.score >= ref.threshold) flips++;
      add(sum, index, Math.abs(score - ref.score));
      add(count, index, 1);
    }
    const field = new Float64Array(size * size);
    let min = Infinity,
      max = 0;
    for (let y = 0; y < size; y++) {
      let value = 0,
        n = 0;
      for (let x = 0; x < size; x++) {
        const i = y * pitch + x;
        value += sum[i];
        n += count[i];
        sum[i] = value + (y ? sum[i - pitch] : 0);
        count[i] = n + (y ? count[i - pitch] : 0);
        const mean = sum[i] / count[i];
        field[y * size + x] = mean;
        max = Math.max(mean, max);
        min = Math.min(mean, min);
      }
    }
    // Heatmap only. The original photograph remains unmodified under the canvas.
    const ramp = [
      [10, 21, 57, 148],
      [49, 38, 107, 149],
      [130, 49, 111, 151],
      [212, 66, 63, 155],
      [255, 148, 40, 168],
      [255, 226, 100, 192],
      [255, 248, 174, 199],
    ];
    const overlay = document.createElement("canvas");
    overlay.width = overlay.height = size;
    const pen = overlay.getContext("2d");
    const img = pen.createImageData(size, size);
    // The fine contour follows the top decile of the measured sensitivity field.
    const cut = field.slice().sort()[Math.floor(0.9 * field.length)];
    field.forEach((value, i) => {
      const level = ((value - min) / (max - min || 1)) * (ramp.length - 1);
      const j = Math.min(Math.floor(level), ramp.length - 2);
      for (let c = 0; c < 4; c++) img.data[i * 4 + c] = ramp[j][c] + (level - j) * (ramp[j + 1][c] - ramp[j][c]);
    });
    pen.putImageData(img, 0, 0);
    if (max > min) {
      pen.beginPath();
      for (let y = 0; y < size - 1; y++)
        for (let x = 0; x < size - 1; x++) {
          const i = y * size + x;
          const a = field[i],
            b = field[i + 1],
            c = field[i + size + 1],
            d = field[i + size];
          let segment = false;
          const point = (u, v) => {
            if (segment) pen.lineTo(x + u + 0.5, y + v + 0.5);
            else pen.moveTo(x + u + 0.5, y + v + 0.5);
            segment = !segment;
          };
          if (a >= cut !== b >= cut) point((cut - a) / (b - a), 0);
          if (b >= cut !== c >= cut) point(1, (cut - b) / (c - b));
          if (d >= cut !== c >= cut) point((cut - d) / (c - d), 1);
          if (a >= cut !== d >= cut) point(0, (cut - a) / (d - a));
        }
      pen.lineWidth = 0.88;
      pen.strokeStyle = "rgba(255,248,181,.94)";
      pen.stroke();
    }
    const result = { overlay, flips };
    run.maps.set(layer, result);
    return result;
  }
  function setMap(layer, contribution = false) {
    const { trace } = current;
    const { overlay, flips } = measure(current, layer);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);
    $("#probe-map-name").textContent = (contribution ? "Layer " + layer : nameFor(layer)) + " · Blur sensitivity";
    root
      .querySelectorAll("[data-probe]")
      .forEach((el) =>
        el.setAttribute(
          "aria-pressed",
          String(Number(el.dataset.probe) === layer && el.parentElement.classList.contains("probe-bars") === contribution)
        )
      );
    const output = $("#probe-observation");
    const heading = document.createElement("b");
    if (!contribution) {
      const ref = layer === 0 ? trace : trace.baseline;
      heading.textContent = nameFor(layer) + " margin " + signed(ref.margin) + " × 10⁻⁶. ";
      const note = flips
        ? "Blurring the image changed the decision at " + flips.toLocaleString("en-US") + " of 2,025 positions."
        : "The decision stayed the same at all 2,025 blur positions.";
      output.replaceChildren(heading, note);
    } else {
      const row = trace.layers[layer - 1];
      heading.textContent = "Layer " + layer + " contributes " + signed(row.margin_contribution) + " × 10⁻⁶ to Voyager. ";
      const routers =
        row.selected_by === 5
          ? "All five routers select it"
          : row.selected_by === 1
            ? "One router selects it"
            : row.selected_by + " of 5 routers select it";
      output.replaceChildren(
        heading,
        routers + " on the original photo, pushing the score toward " + (row.margin_contribution < 0 ? "rejection." : "acceptance.")
      );
    }
  }
  function showBars(trace) {
    const bars = $(".probe-bars");
    const extent = Math.max(...trace.layers.map((r) => Math.abs(r.margin_contribution)));
    bars.replaceChildren();
    for (const row of trace.layers) {
      const n = row.layer;
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.probe = n;
      b.disabled = !row.selected_by;
      const contribution = row.margin_contribution;
      b.setAttribute("aria-label", "Layer " + n + (b.disabled ? ", unused" : ", contribution " + signed(contribution) + " millionths"));
      b.title = b.getAttribute("aria-label");
      b.className = contribution < 0 ? "reject" : "accept";
      b.style.setProperty("--extent", 46 * Math.abs(contribution / extent) + "%");
      b.append(document.createElement("i"), String(n));
      b.addEventListener("click", () => setMap(n, true));
      bars.appendChild(b);
    }
  }
  function position() {
    const v = Number(split.value);
    wipe.style.setProperty("--cut", v + "%");
    split.setAttribute("aria-valuetext", v + "% original, " + (100 - v) + "% sensitivity map");
  }
  position();
  split.addEventListener("input", position);

  function expand(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.querySelector("small").textContent = open ? "Four examples · CLIP ViT-B/16" : "Choose a photo to reveal the evidence.";
  }
  function updateUrl() {
    const url = new URL(location.href);
    url.hash = "demo";
    url.searchParams.set("example", chosen.id);
    history.replaceState(null, "", url);
  }
  async function choose(item, share = false) {
    const token = ++version;
    expand(true);
    chosen = item;
    if (share) updateUrl();
    for (const b of root.querySelectorAll("[data-photo]")) b.setAttribute("aria-pressed", String(b.dataset.photo === item.id));
    panel.setAttribute("aria-busy", "true");
    panel.inert = true;
    $("#probe-error").hidden = true;
    try {
      const run = await load(item);
      if (token !== version) return;
      current = run;
      const trace = run.trace;
      $("#probe-photo").src = item.image;
      $("#probe-photo").alt = item.alt;
      $("#probe-source").textContent = item.source + " · " + (item.reference === "ID" ? "Known class (ID)" : "Outlier (OOD)");
      $("#probe-title").textContent = item.title;
      $("#probe-story").textContent = stories[item.id];
      $("#probe-trace").href = "demo/?example=" + item.id;
      for (const b of root.querySelectorAll(".probe-models button")) {
        const ref = b.dataset.probe === "0" ? trace : trace.baseline;
        b.setAttribute(
          "aria-label",
          (b.dataset.probe === "0" ? "Voyager" : "Last layer alone") +
            (ref.decision === "ID-like" ? " accepts" : " rejects") +
            ". Show its blur sensitivity map."
        );
        b.querySelector("strong").textContent = ref.decision === "ID-like" ? "Accept" : "Reject";
        b.dataset.correct = String(ref.decision === trace.reference_label + "-like");
      }
      showBars(trace);
      setMap(0);
      split.value = 42;
      position();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
      }
    } catch (error) {
      if (token === version) $("#probe-error").hidden = false;
    } finally {
      if (token === version) {
        panel.removeAttribute("aria-busy");
        panel.inert = false;
      }
    }
  }
  for (const item of cases) {
    const b = document.createElement("button");
    const image = new Image(60, 60);
    image.src = item.image;
    image.alt = "";
    b.type = "button";
    b.dataset.photo = item.id;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-controls", "probe-view");
    b.append(image, item.label);
    b.addEventListener("click", () => choose(item, true));
    $(".probe-picker").appendChild(b);
  }
  for (const b of root.querySelectorAll(".probe-models button")) b.addEventListener("click", () => setMap(Number(b.dataset.probe)));
  function selectedHero() {
    return cases.find((item) => document.querySelector('[data-hero-example="' + item.id + '"]').getAttribute("aria-pressed") === "true") || cases[0];
  }
  toggle.addEventListener("click", () => {
    if (panel.hidden) choose(chosen || selectedHero(), true);
    else {
      expand(false);
      root.querySelectorAll("[data-photo]").forEach((b) => b.setAttribute("aria-pressed", "false"));
      const url = new URL(location.href);
      if (url.hash === "#demo") {
        url.hash = "";
        url.searchParams.delete("example");
        history.replaceState(null, "", url);
      }
    }
  });
  root.hidden = false;
  for (const link of document.querySelectorAll("#demo-link, #probe-launch, .route-try")) {
    link.href = "#demo";
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      choose(link.id === "probe-launch" ? selectedHero() : chosen || selectedHero(), true);
      root.scrollIntoView({ block: "start" });
      toggle.focus({ preventScroll: true });
    });
  }
  function openFromLink() {
    if (location.hash === "#demo") {
      const key = new URLSearchParams(location.search).get("example");
      choose(cases.find((c) => c.id === key) || cases[0]);
    }
  }
  addEventListener("hashchange", openFromLink);
  openFromLink();
})();
