(() => {
  "use strict";
  const get = (selector) => document.querySelector(selector);
  const data = (id) => JSON.parse(get(id).textContent);
  const rates = data("#route-data");
  const samples = data("#photo-routes-data");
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
    function point(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      select(Math.min(buttons.length - 1, Math.max(0, Math.floor(((e.clientX - rect.left) * buttons.length) / rect.width))));
    }
    for (const graph of area.querySelectorAll(".scan-graph")) {
      graph.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "touch" || e.buttons) point(e);
      });
      graph.addEventListener("click", point);
    }
    return (label, index) => {
      last = -1;
      buttons.forEach((b, i) => b.setAttribute("aria-label", label(i)));
      select(index);
    };
  }

  const rows = [...photos.querySelectorAll(".scan-photo")];
  const all = photos.querySelector(".scan-all");
  let dataset, inclusion;
  const setPhotoCursor = cursor(photos, (i) => {
    all.querySelector("strong").textContent = percent(inclusion[i]);
    rows.forEach((row, k) => (row.querySelector("strong").textContent = dataset.photos[k].counts[i] + " / 5"));
  });
  const setButtons = samples.map((sample, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = sample.name + "<span>" + sample.n.toLocaleString("en-US") + " photos</span>";
    button.addEventListener("click", () => switchDataset(i));
    photos.querySelector(".plot-sets").append(button);
    return button;
  });
  function switchDataset(index) {
    dataset = samples[index];
    inclusion = rates.inclusion[rates.rows.indexOf(dataset.name)];
    const top = rates.blocks
      .slice()
      .sort((a, b) => inclusion[b - 1] - inclusion[a - 1])
      .slice(0, 3);
    setButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
    plot(all.querySelector(".scan-graph"), inclusion, 0, 100, [0, 50, 100], { top });
    rows.forEach((row, k) => {
      const item = dataset.photos[k];
      const img = row.querySelector("img");
      img.alt = item.name;
      img.src = "assets/routes/" + dataset.name.toLowerCase() + "-" + (k + 1) + ".png";
      row.querySelector("figcaption").textContent = item.name;
      plot(row.querySelector(".scan-graph"), item.counts, 0, 5, [0, 5], {});
    });
    photos.querySelector("figcaption strong").textContent = dataset.insight;
    setPhotoCursor(
      (i) =>
        "Layer " +
        (i + 1) +
        ". " +
        dataset.name +
        " selection rate " +
        percent(inclusion[i]) +
        ". " +
        dataset.photos.map((photo) => photo.name + ", " + photo.counts[i] + " of 5 routers").join(". "),
      index === 1 ? 1 : 0
    );
  }
  switchDataset(0);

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

  const anchors = { routes: "#layer-use", evidence: "#routed-examples", sparsity: "#sparse-experts" };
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
})();
