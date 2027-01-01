(() => {
  const root = document.querySelector(".wc-space");
  if (!root) return;
  const { hist, umap } = JSON.parse(root.querySelector("#wc-space-data").textContent);
  const plot = root.querySelector(".wc-space-hist");
  function svg(parent, name, attrs, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    parent.appendChild(el);
    return el;
  }
  const ink = "#4b5c76";
  const x = (score) => 37 + (394 * (score - 0.3)) / 0.7;
  const y = (height) => 230 - 23 * height;
  svg(plot, "text", { x: 36, y: 24, fill: ink }, "Density");
  for (let j = 0; j <= 8; j += 2) {
    svg(plot, "line", { x1: x(0.3), x2: x(1), y1: y(j), y2: y(j), stroke: j ? "#d9e1ea" : "#8292a9" });
    svg(plot, "text", { x: 23, y: y(j) + 5, "text-anchor": "end", fill: ink }, j);
  }
  for (let j = 3; j <= 10; j++) {
    svg(plot, "text", { x: x(j / 10), y: 251, "text-anchor": "middle", fill: ink }, (j / 10).toFixed(1));
  }
  svg(plot, "text", { x: 234, y: 280, "text-anchor": "middle", fill: ink }, "Cosine similarity");
  // Step outlines retain the exact heights of the shared 0.01-wide bins.
  function path(values) {
    let d = "M37,230";
    for (let i = 30; i < values.length; i++) {
      d += "V" + y(values[i]).toFixed(2) + "H" + x((i + 1) * hist.step).toFixed(2);
    }
    return d + "V230";
  }
  const density = {};
  for (const k of ["web", "id"]) {
    const { counts, n, mean } = hist[k];
    density[k] = counts.map((count) => count / (n * hist.step));
    const grp = svg(plot, "g", { color: k === "web" ? "#e95529" : "#203fd4" });
    const d = path(density[k]);
    const dark = k === "web" ? "#b23913" : "#203fd4";
    const ly = k === "web" ? 91 : 66;
    svg(grp, "line", { x1: 55, x2: 78, y1: ly, y2: ly, stroke: "currentColor", "stroke-width": 3.5 });
    svg(grp, "text", { x: 87, y: ly + 5, fill: dark, "font-weight": 600 }, k === "id" ? "ImageNet" : "WebContEX");
    svg(grp, "path", { class: "wc-space-fill", d, fill: "currentColor", "fill-opacity": 0.2 });
    svg(grp, "path", { class: "wc-space-line", d, stroke: "currentColor", fill: "none", pathLength: 1, "stroke-linejoin": "round" });
    svg(grp, "line", { x1: x(mean), x2: x(mean), y1: 34, y2: 230, stroke: dark, "stroke-width": 1.3, "stroke-dasharray": "4 3" });
    svg(grp, "text", { class: "wc-space-mean", x: x(mean), y: 24, "text-anchor": "middle", fill: dark }, mean.toFixed(2));
  }
  // One joint UMAP fit. Both views use a single affine transform with no added jitter.
  const known = root.querySelector(".wc-known");
  const both = root.querySelector(".wc-combined");
  const label = root.querySelector("#wc-added-label");
  const toggle = root.querySelector(".wc-toggle");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const blue = "#203fd4",
    orange = "#ec4b16";
  const id = known.getContext("2d"),
    overlay = both.getContext("2d");
  const pins = JSON.parse(root.querySelector("#wc-pairs").textContent);
  const examples = root.querySelector(".wc-examples");
  const project = ([x, y]) => [(x + 1) * 64, 630 - (y - 0.86) * 77];
  let selected = 0;
  function markers(ctx, key) {
    const drawRing = (item, active) => {
      const [cx, cy] = project(umap[key][item[key]]);
      ctx.beginPath();
      ctx.arc(cx, cy, active ? 19 : 9.3, 0, 2 * Math.PI);
      ctx.strokeStyle = active ? "#142143" : "#fff";
      ctx.lineWidth = active ? 10 : 6;
      ctx.stroke();
      ctx.fillStyle = key === "id" ? blue : orange;
      ctx.fill();
      if (active) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    };
    for (const item of pins) drawRing(item, false);
    drawRing(pins[selected], true);
  }
  function drawID() {
    id.clearRect(0, 0, known.width, known.height);
    dots(id, umap.id, blue, 0.62);
    markers(id, "id");
  }
  function dots(ctx, points, fill, opacity) {
    ctx.fillStyle = fill;
    ctx.globalAlpha = opacity;
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(...project([x, y]), 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawID();
  // Pre-render the web points to keep the reveal smooth on small devices.
  const layer = document.createElement("canvas");
  layer.width = both.width;
  layer.height = both.height;
  dots(layer.getContext("2d"), umap.web, orange, 0.7);
  let shown = true,
    frame = null,
    progress = 1,
    touched = false;
  function draw(p) {
    progress = p;
    overlay.clearRect(0, 0, both.width, both.height);
    overlay.globalAlpha = 1 - 0.36 * p;
    overlay.drawImage(known, 0, 0);
    overlay.globalAlpha = 1;
    if (p > 0) {
      overlay.save();
      overlay.beginPath();
      overlay.rect(0, 0, p * both.width, both.height);
      overlay.clip();
      overlay.drawImage(layer, 0, 0);
      markers(overlay, "web");
      overlay.restore();
    }
  }
  function reveal(from, to) {
    cancelAnimationFrame(frame);
    if (motion.matches || from === to) {
      draw(to);
      return;
    }
    const start = performance.now();
    function animate(time) {
      const f = Math.min(1, Math.max(0, time - start) / (to === 1 ? 1250 : 600));
      draw(from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * f)));
      if (f < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }
  toggle.addEventListener("click", () => {
    touched = true;
    shown = !shown;
    toggle.textContent = shown ? "Hide WebContEX" : "Add WebContEX";
    label.textContent = shown ? "+ WebContEX (OOD)" : "ImageNet (ID)";
    both.setAttribute(
      "aria-label",
      shown ? "4,000 retrieved images in orange over the same ImageNet points." : "Only the 4,000 ImageNet images in blue."
    );
    root.classList.toggle("wc-id-only", !shown);
    reveal(progress, shown ? 1 : 0);
  });
  const text = (selector, value) => {
    root.querySelector(selector).textContent = value;
  };
  const link = (url, value) => {
    const a = document.createElement("a");
    a.textContent = value;
    a.href = url;
    return a;
  };
  // A dot on the orange curve is its recorded similarity to its actual nearest ID neighbor.
  const ticks = svg(plot, "g", { "aria-hidden": "true" });
  function highlight() {
    ticks.replaceChildren();
    const item = pins[selected];
    for (const [k, v, c] of [
      ["web", item.sim, orange],
      ["id", item.idSim, blue],
    ]) {
      const i = Math.min(99, Math.floor(v * 100));
      const cy = y(density[k][i]);
      svg(ticks, "line", { x1: x(v), x2: x(v), y1: cy, y2: 230, stroke: c, "stroke-width": 1.2, opacity: 0.6 });
      svg(ticks, "circle", { cx: x(v), cy, r: 5.6, fill: c, stroke: "white", "stroke-width": 2.2 });
    }
    drawID();
    draw(progress);
  }
  function choose(index, focus = false) {
    selected = (index + pins.length) % pins.length;
    const item = pins[selected];
    const name = item.idName[0].toUpperCase() + item.idName.slice(1);
    text("#wc-pair-index", "Pair " + (selected + 1) + " of " + pins.length);
    text("#wc-id-label", name);
    text("#wc-web-label", item.webName);
    text("#wc-id-source", item.reference);
    for (const k of ["id", "web"]) {
      const img = root.querySelector("#wc-" + k + "-image");
      img.alt = k === "id" ? "ImageNet example labelled " + item.idName : item.webName + " retrieved for “" + item.query + "”";
      img.src = "assets/pairs/" + selected + "-" + k + ".webp";
      img.loading = "eager";
    }
    const credit = root.querySelector("#wc-credit");
    credit.replaceChildren(link(item.src, item.credit), " · ", item.licenseUrl ? link(item.licenseUrl, item.lic) : item.lic);
    const metric = document.createElement("strong");
    metric.textContent = item.sim.toFixed(3);
    root.querySelector(".wc-pair-result").replaceChildren("Query “" + item.query + "”", document.createElement("br"), "Cosine similarity ", metric);
    highlight();
    if (focus && examples.getBoundingClientRect().bottom > innerHeight - 8) {
      examples.scrollIntoView({ block: "nearest", behavior: motion.matches ? "instant" : "smooth" });
    }
  }
  function nearest(distance) {
    let best = Infinity,
      winner = 0;
    pins.forEach((item, i) => {
      const d = distance(item);
      if (d < best) {
        winner = i;
        best = d;
      }
    });
    choose(winner, true);
  }
  for (const map of [known, both]) {
    map.addEventListener("click", (event) => {
      const box = map.getBoundingClientRect();
      const mx = ((event.clientX - box.left) * map.width) / box.width;
      const my = ((event.clientY - box.top) * map.height) / box.height;
      const group = map === both && shown ? "web" : "id";
      nearest((item) => {
        const [x, y] = project(umap[group][item[group]]);
        return Math.hypot(mx - x, my - y);
      });
    });
  }
  plot.addEventListener("click", (event) => {
    const mouse = new DOMPoint(event.clientX, event.clientY).matrixTransform(plot.getScreenCTM().inverse());
    nearest((item) => {
      const dist = (k, v) => Math.hypot(x(v) - mouse.x, 0.36 * (y(density[k][Math.floor(v * 100)]) - mouse.y));
      return Math.min(dist("web", item.sim), dist("id", item.idSim));
    });
  });
  root.querySelector("#wc-previous").addEventListener("click", () => choose(selected - 1));
  root.querySelector("#wc-next").addEventListener("click", () => choose(selected + 1));
  examples.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step) {
      event.preventDefault();
      choose(selected + step);
    }
  });
  examples.hidden = false;
  choose(0);
  root.querySelector(".wc-space-plots").hidden = false;
  draw(1);
  if ("IntersectionObserver" in window && !motion.matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            if (e.target === both && !touched) reveal(0, 1);
            if (e.target === plot) plot.classList.add("wc-space-seen");
            observer.unobserve(e.target);
          }
      },
      { threshold: 0.5 }
    );
    observer.observe(plot);
    observer.observe(both);
  }
})();
