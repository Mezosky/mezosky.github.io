(() => {
  "use strict";
  const get = (selector) => document.querySelector(selector);
  const data = (id) => JSON.parse(get(id).textContent);
  const rates = data("#route-data");
  const limits = data("#sparse-data");
  const photos = get("#photo-routes");
  const sparse = get("#sparse-plot");
  const percent = (value) => value.toFixed(2) + "%";

  // The 11 equally spaced column centres drive the marks, ticks and hit areas.
  // SVG scales only the paths. Labels and point diameters stay in CSS pixels.
  function plot(graph, values, lo, hi, ticks, options) {
    const y = (v) => (100 * (hi - v)) / (hi - lo);
    const points = (v) => v.map((d, i) => i * 100 + 50 + "," + y(d));
    const ticksHTML = ticks.map((v) => '<span class="scan-tick" style="top:' + y(v) + '%">' + v + (options.top ? "%" : "") + "</span>").join("");
    const marks = values.map((v, i) => {
      const bar = Boolean(options.top);
      const best = bar && options.top.includes(i + 1);
      return (
        '<i class="' +
        (bar ? "scan-bar" : "scan-dot") +
        (best ? " scan-best" : "") +
        '" style="left:' +
        ((i + 0.5) / values.length) * 100 +
        "%;top:" +
        y(v) +
        "%;--delay:" +
        i * 28 +
        'ms"></i>'
      );
    });
    let paths = "";
    if (!options.top) {
      const curve = points(values).join(" ");
      const deviation = options.sd;
      const ribbon = deviation
        ? points(values.map((v, i) => v + deviation[i]))
            .concat(points(values.map((v, i) => v - deviation[i])).reverse())
            .join(" ")
        : "50,100 " + curve + " 1050,100";
      paths =
        '<svg viewBox="0 0 1100 100" preserveAspectRatio="none"><polygon points="' +
        ribbon +
        '"/>' +
        (deviation ? '<path class="scan-base" d="M0 ' + y(values[0]) + 'h1100"/>' : "") +
        '<polyline points="' +
        curve +
        '"/></svg>';
    }
    graph.setAttribute("aria-hidden", "true");
    graph.innerHTML = ticksHTML + paths + marks.join("");
  }

  // A single roving tab stop reads every series at the same horizontal position.
  function cursor(figure, inspect) {
    const area = figure.querySelector(".scan-area");
    const keys = area.querySelector(".scan-keys");
    const readout = area.querySelector(".scan-axis span");
    const buttons = rates.blocks.map((layer, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = layer;
      button.addEventListener("click", () => select(i));
      button.addEventListener("focus", () => select(i));
      button.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "mouse") select(i);
      });
      button.addEventListener("keydown", (e) => {
        const positions = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: rates.blocks.length - 1 };
        if (!Object.prototype.hasOwnProperty.call(positions, e.key)) return;
        e.preventDefault();
        buttons[Math.min(buttons.length - 1, Math.max(0, positions[e.key]))].focus();
      });
      keys.append(button);
      return button;
    });
    let last = -1;
    function select(index) {
      if (index === last) return;
      last = index;
      readout.textContent = index + 1;
      buttons.forEach((b, i) => {
        b.tabIndex = i === index ? 0 : -1;
        b.setAttribute("aria-pressed", String(i === index));
      });
      for (const graph of area.querySelectorAll(".scan-graph")) {
        graph.style.setProperty("--cursor", ((index + 0.5) * 100) / buttons.length + "%");
        graph.querySelectorAll("i").forEach((mark, i) => mark.classList.toggle("scan-picked", index === i));
      }
      inspect(index);
    }
    bindGraphs(area, select);
    return (label, index) => {
      last = -1;
      buttons.forEach((b, i) => b.setAttribute("aria-label", label(i)));
      select(index);
    };
  }

  function bindGraphs(container, select) {
    function point(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      const index = Math.floor(((e.clientX - rect.left) * rates.blocks.length) / rect.width);
      select(Math.min(rates.blocks.length - 1, Math.max(0, index)));
    }
    for (const graph of container.querySelectorAll(".scan-graph")) {
      graph.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "touch" || e.buttons) point(e);
      });
      graph.addEventListener("click", point);
    }
  }

  // The photo rows are the source of truth, including in the text-only view.
  const scrub = get(".route-scrub");
  const depth = get("#route-depth");
  const [previous, next] = scrub.querySelectorAll("button");
  const choicesBySet = photos.querySelector(".plot-sets");
  const sets = [...photos.querySelectorAll(".route-set")].map((element, index) => {
    const name = element.querySelector("h4").textContent;
    const inclusion = rates.inclusion[rates.rows.indexOf(name)];
    const top = rates.blocks
      .slice()
      .sort((a, b) => inclusion[b - 1] - inclusion[a - 1])
      .slice(0, 3);
    const selector = document.createElement("button");
    selector.type = "button";
    selector.textContent = name;
    selector.addEventListener("click", () => chooseSet(index));
    choicesBySet.append(selector);
    plot(element.querySelector(".scan-all .scan-graph"), inclusion, 0, 100, [0, 50, 100], { top });
    const ticks = element.querySelector(".route-ticks");
    for (const layer of rates.blocks) {
      const tick = document.createElement("span");
      tick.textContent = layer;
      ticks.append(tick);
    }
    const rows = [...element.querySelectorAll(".scan-photo")].map((row) => {
      const counts = row.querySelector(".route-counts").textContent.trim().split(/\s+/).map(Number);
      row.querySelector("img").dataset.votes = counts.join(" ");
      plot(row.querySelector(".scan-graph"), counts, 0, 5, [], {});
      return { counts, value: row.querySelector("strong"), alt: row.querySelector("img").alt };
    });
    return { name, selector, element, inclusion, rows, ticks: ticks.children, rate: element.querySelector(".route-mean strong") };
  });
  let selected = -1;
  const smallScreen = matchMedia("(max-width: 699px)");
  function chooseSet(index) {
    sets.forEach(({ element, selector }, i) => {
      selector.setAttribute("aria-pressed", String(i === index));
      element.classList.toggle("is-current", i === index);
    });
    describeLayer();
  }
  function describeLayer() {
    if (selected < 0) return;
    const visible = sets.filter((s) => !smallScreen.matches || s.element.classList.contains("is-current"));
    const details = visible.map(
      ({ name, rate, rows }) =>
        name + " " + rate.textContent + ". " + rows.map((row) => row.alt + ", " + row.counts[selected] + " of five").join(". ")
    );
    depth.setAttribute("aria-valuetext", "Layer " + (selected + 1) + ". " + details.join(". "));
  }
  function selectLayer(index) {
    if (index === selected) return;
    const last = selected;
    selected = index;
    get("#route-number").textContent = depth.value = String(index + 1);
    depth.style.setProperty("--filled", (index / (rates.blocks.length - 1)) * 100 + "%");
    photos.style.setProperty("--cursor", ((index + 0.5) * 100) / rates.blocks.length + "%");
    previous.disabled = index === 0;
    next.disabled = index === rates.blocks.length - 1;
    for (const { element, rows, inclusion, rate, ticks } of sets) {
      rate.textContent = percent(inclusion[index]);
      if (last >= 0) ticks[last].classList.remove("selected");
      ticks[index].classList.add("selected");
      for (const graph of element.querySelectorAll(".scan-graph")) {
        const marks = graph.querySelectorAll("i");
        if (last >= 0) marks[last].classList.remove("scan-picked");
        marks[index].classList.add("scan-picked");
      }
      for (const row of rows) row.value.textContent = row.counts[index] + " / 5";
    }
    describeLayer();
  }
  chooseSet(0);
  smallScreen.addEventListener("change", describeLayer);
  bindGraphs(photos, selectLayer);
  previous.addEventListener("click", () => selectLayer(Math.max(0, selected - 1)));
  next.addEventListener("click", () => selectLayer(Math.min(rates.blocks.length - 1, selected + 1)));
  depth.addEventListener("input", () => selectLayer(Number(depth.value) - 1));
  selectLayer(Number(depth.value) - 1);
  photos.classList.add("ready");
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          photos.classList.add("started");
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(photos);
  }
  choicesBySet.hidden = false;
  scrub.hidden = false;
  get("#route-legend").hidden = false;
  get(".route-lead p").textContent = "Slide across layers or open a photo to see where each layer responds.";

  const metrics = [
    { name: "AUROC", key: "auroc", ticks: [90, 91, 92], lo: 89.5, hi: 92.15 },
    { name: "FPR at 95", key: "fpr95", ticks: [34, 38, 42, 46], lo: 32, hi: 47 },
  ];
  const series = [...sparse.querySelectorAll(".scan-metric")];
  metrics.forEach(({ key, lo, hi, ticks }, k) => {
    plot(
      series[k].querySelector(".scan-graph"),
      limits.map((row) => row[key]),
      lo,
      hi,
      ticks,
      { sd: limits.map((row) => row[key + "SD"]) }
    );
  });
  const setLimit = cursor(sparse, (i) => {
    sparse.querySelector(".limit-unit").textContent = i === 0 ? "layer" : "layers";
    metrics.forEach(({ key }, k) => {
      series[k].querySelector("strong").textContent = percent(limits[i][key]);
      series[k].querySelector("small").textContent = "± " + limits[i][key + "SD"].toFixed(2) + " pp";
    });
  });
  setLimit(
    (i) =>
      (i === 0 ? "Last layer alone" : "Up to " + (i + 1) + " layers") +
      ". " +
      metrics
        .map(
          ({ name, key }) => name + " " + percent(limits[i][key]) + ", standard deviation " + limits[i][key + "SD"].toFixed(2) + " percentage points"
        )
        .join(". "),
    8
  );

  const anchors = { routes: "#layer-use", sparsity: "#sparse-experts" };
  const choices = document.querySelectorAll("[data-figure]");
  function show(key) {
    for (const button of choices) {
      const active = button.dataset.figure === key;
      button.classList.toggle("chosen", active);
      button.setAttribute("aria-pressed", String(active));
      document.getElementById(button.getAttribute("aria-controls")).hidden = !active;
      get('[data-guide="' + button.dataset.figure + '"]').hidden = !active;
    }
  }
  for (const button of choices) {
    button.addEventListener("click", () => {
      show(button.dataset.figure);
      const url = new URL(location.href);
      url.searchParams.delete("example");
      url.hash = anchors[button.dataset.figure];
      history.replaceState(null, "", url);
    });
  }
  function fromLink() {
    const key = Object.keys(anchors).find((k) => anchors[k] === location.hash);
    if (key) show(key);
  }
  window.addEventListener("hashchange", fromLink);
  fromLink();

  // Loading the fonts and building the plots can shift an initial deep link.
  // Respect any input from the reader while the first layout settles.
  const initial = location.hash;
  if (["#gallery", "#webcontex", "#webcontex-umap", "#routed-examples", "#sparse-experts", "#layer-use", "#demo"].includes(initial)) {
    const target = get(initial);
    // Avoid racing the browser's smooth fragment scroll to a stale position.
    document.documentElement.classList.add("landing-on-figure");
    const events = ["pointerdown", "wheel", "keydown", "touchstart", "hashchange"];
    let interrupted = false;
    const cancel = () => {
      interrupted = true;
    };
    events.forEach((name) => window.addEventListener(name, cancel, { passive: true }));
    window.addEventListener(
      "load",
      async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        events.forEach((name) => window.removeEventListener(name, cancel));
        document.documentElement.classList.remove("landing-on-figure");
        if (!interrupted && initial === location.hash && target && !target.hidden) {
          target.scrollIntoView({ block: "start", behavior: "instant" });
        }
      },
      { once: true }
    );
  }
})();
