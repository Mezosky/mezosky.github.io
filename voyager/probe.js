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
    "routing-win": "The last layer accepts the flowers. Layers 8–10 help push Voyager’s score below the rejection threshold.",
    "id-rescue": "This folding chair is an ImageNet class. The last layer rejects the photo, but layers 7–10 help Voyager recognize it as familiar.",
    "texture-win": "The last layer accepts this honeycomb. Layers 9–11 tip the decision toward rejection.",
    "puffin-win": "The last layer accepts this crop. Three of five routers select layer 11, which pulls the score below the rejection threshold.",
    "bird-win": "The last layer accepts the bird. Three routers also select layer 11, whose negative contribution outweighs layers 3 and 12.",
  };
  let chosen,
    current,
    version = 0;
  const signed = (n) => (n < 0 ? "−" : "+") + Math.abs(n * 1e6).toFixed(2);
  const nameFor = (n) => (n === 0 ? "Voyager" : n === 12 ? "Last layer" : "Layer " + n);

  async function load(item) {
    const img = new Image();
    img.src = item.image;
    const [run] = await Promise.all([window.VoyagerBlurMap.load(item.id), img.decode()]);
    return run;
  }

  function setMap(layer, contribution = false) {
    const { trace } = current;
    const { overlay, flips } = window.VoyagerBlurMap.measure(current, layer, true);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);
    $("#probe-map-name").textContent = (contribution ? "Layer " + layer : nameFor(layer)) + " · Regional evidence";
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
    split.setAttribute("aria-valuetext", v + "% original, " + (100 - v) + "% regional evidence");
  }
  position();
  split.addEventListener("input", position);

  function expand(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.querySelector("small").textContent = open ? "Five errors Voyager corrects" : "Choose a photo to reveal the evidence.";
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
      $("#probe-source").textContent =
        item.source + " · Ground truth · " + (trace.reference_label === "ID" ? "Known (ID) · Accept" : "Outlier (OOD) · Reject");
      $("#probe-title").textContent = item.title;
      $("#probe-story").textContent = stories[item.id];
      if (item.id === "bird-win") {
        const link = document.createElement("a");
        link.href = "#layer-evidence";
        link.textContent = "Try removing layer 11 ↓";
        $("#probe-story").append(" ", link);
      }
      $("#probe-trace").href = "demo/?example=" + item.id;
      for (const b of root.querySelectorAll(".probe-models button")) {
        const ref = b.dataset.probe === "0" ? trace : trace.baseline;
        const correct = ref.decision === trace.reference_label + "-like";
        b.querySelector("small").textContent = correct ? "✓ Correct" : "✕ Incorrect";
        b.setAttribute(
          "aria-label",
          (b.dataset.probe === "0" ? "Voyager" : "Last layer alone") +
            (ref.decision === "ID-like" ? " accepts" : " rejects") +
            (correct ? ". Correct." : ". Incorrect.") +
            " Show which regions favor OOD or ID."
        );
        b.querySelector("strong").textContent = ref.decision === "ID-like" ? "Accept" : "Reject";
        b.dataset.correct = String(correct);
      }
      showBars(trace);
      setMap(0);
      // Keep the divider between the two puffins when their photo opens.
      split.value = item.id === "bird-win" ? 61 : item.id === "puffin-win" ? 57 : 42;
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
