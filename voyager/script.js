(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const header = $(".site-header");
  const menu = $("#menu-toggle");
  menu.hidden = false;
  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  }
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  header.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!header.contains(event.target)) setMenu(false);
  });
  header.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
  });
  const sections = [...header.querySelectorAll('nav a[href^="#"], #demo-link')].map((link) => [
    link,
    $(link.id === "demo-link" ? "#demo" : link.hash),
  ]);
  let pending = false;
  function updateHeader() {
    pending = false;
    const here = sections.filter(([, el]) => !el.hidden && el.getBoundingClientRect().top <= header.offsetHeight + 95).pop();
    for (const item of sections) {
      if (item === here) item[0].setAttribute("aria-current", "location");
      else item[0].removeAttribute("aria-current");
    }
  }
  window.addEventListener(
    "scroll",
    () => {
      if (!pending) requestAnimationFrame(updateHeader);
      pending = true;
    },
    { passive: true }
  );
  updateHeader();

  if ("IntersectionObserver" in window) {
    const chartObserver = new IntersectionObserver(
      function (entries) {
        if (!entries[0].isIntersecting) return;
        entries[0].target.classList.add("plotted");
        chartObserver.disconnect();
      },
      { threshold: 0.3 }
    );
    chartObserver.observe($("#shift-comparison"));
  }
  const names = ["MCM", "GL-MCM", "MoD", "CoOp", "LoCoOp", "ID-Like", "Local-Prompt", "Voyager"];
  const data = {
    4: [
      [30.91, 37.59, 44.69, 57.77, 42.74],
      [17.42, 30.75, 37.62, 55.2, 35.25],
      [15.98, 45.58, 35.71, 25.51, 30.7],
      [14.6, 28.48, 36.49, 43.13, 30.67],
      [16.05, 23.44, 32.87, 42.28, 28.66],
      [8.98, 42.03, 44, 25.27, 30.07],
      [9.65, 20.4, 29.39, 51.2, 27.66],
      [3.93, 21.65, 21.88, 27.96, 18.86],
    ],
    1: [
      [30.91, 37.59, 44.69, 57.77, 42.74],
      [17.42, 30.75, 37.62, 55.2, 35.25],
      [15.98, 45.58, 35.71, 25.51, 30.7],
      [18.95, 29.58, 38.72, 48.03, 33.82],
      [21.67, 22.98, 31.41, 49.79, 31.46],
      [14.57, 44.02, 41.74, 26.77, 31.78],
      [18.52, 34.79, 41.11, 54.45, 37.22],
      [4.38, 25.64, 24.64, 32.85, 21.88],
    ],
  };
  const mobile = matchMedia("(max-width: 600px)");
  const shifts = ["iNaturalist", "SUN", "Places", "DTD"];
  const photos = ["inaturalist", "sun", "places", "dtd"];
  const plot = $("#shift-comparison");
  const rows = shifts.map((name, i) => {
    const row = document.createElement("div");
    row.className = "shift-row";
    row.innerHTML =
      '<div class="shift-name"><img src="assets/example-' +
      photos[i] +
      '.webp" width="60" height="60" alt="" loading="lazy"><b>' +
      name +
      "</b></div>" +
      '<div class="shift-axis"><div class="shift-interval"></div><div class="shift-start"><span class="hero-sr-only">Voyager </span><b></b></div><div class="shift-end"><span class="hero-sr-only">Last layer </span><b></b></div></div>';
    plot.querySelector(".shift-map").appendChild(row);
    return row;
  });
  function updatePlot() {
    const scores = data[$("#shots").value];
    rows.forEach((row, i) => {
      const last = scores[1][i],
        routed = scores[7][i];
      row.style.setProperty("--routed", (routed / 60) * 100 + "%");
      row.style.setProperty("--last", (last / 60) * 100 + "%");
      row.querySelector(".shift-start b").textContent = routed.toFixed(2) + "%";
      row.querySelector(".shift-end b").textContent = last.toFixed(2) + "%";
    });
    plot.hidden = false;
  }
  function updateColumns() {
    const shots = $("#shots").value;
    const column = Number($("#dataset").value);
    const values = data[shots];
    const note = $("#table-note");
    const setting = shots === "4" ? "four-shot" : "one-shot";
    if (mobile.matches && column !== 5) {
      const at = column - 1;
      const best = Math.min(...values.slice(3).map((row) => row[at]));
      const winner = names[values.findIndex((row, i) => i >= 3 && row[at] === best)];
      note.textContent =
        winner +
        " has the lowest " +
        setting +
        " FPR@95 on " +
        shifts[at] +
        " (" +
        best.toFixed(2) +
        "%)." +
        (winner === "Voyager" ? "" : " Voyager scores " + values[7][at].toFixed(2) + "%.");
    } else {
      note.textContent =
        "Voyager has the lowest " +
        setting +
        " average (" +
        values[7][4].toFixed(2) +
        "%). " +
        (shots === "4" ? "Local-Prompt" : "LoCoOp") +
        " leads on SUN and ID-Like on DTD.";
    }
    $("#results-caption").textContent = "Bold marks the lowest " + setting + " FPR@95 in each column. The first three methods require no training.";
    document
      .querySelectorAll(".results table tr")
      .forEach((row) => [...row.children].forEach((cell, i) => cell.classList.toggle("hide-on-phone", i !== 0 && i !== column)));
  }
  mobile.addEventListener("change", updateColumns);
  updatePlot();
  $("#dataset").addEventListener("change", updateColumns);
  updateColumns();
  $("#shots").addEventListener("change", () => {
    const shots = $("#shots").value,
      values = data[shots];
    const best = Array.from({ length: 5 }, (_, col) => Math.min(...values.slice(3).map((row) => row[col])));
    $("#results-body").innerHTML = values
      .map(
        (row, i) =>
          `<tr${i === 7 ? ' class="ours"' : ""}><th scope="row">${names[i]}${i === 0 || i === 1 ? " <span>zero-shot</span>" : i === 2 ? " <span>fixed fusion</span>" : i === 6 && shots === "1" ? " <span>authors’ rerun</span>" : ""}</th>${row.map((v, col) => `<td>${i >= 3 && v === best[col] ? "<strong>" : ""}${v.toFixed(2)}${i >= 3 && v === best[col] ? "</strong>" : ""}</td>`).join("")}</tr>`
      )
      .join("");
    updatePlot();
    updateColumns();
  });
  if ($("#shots").value !== "4") $("#shots").dispatchEvent(new Event("change"));
  const figures = {
    routes: {
      alt: "Paper figure showing Voyager’s distribution of selected layers.",
      caption:
        "Voyager favors middle layers for ImageNet and earlier layers for textures. The lower panel compares each layer with the average for that dataset and router, so choosing more layers does not inflate the comparison.",
    },
    sparsity: {
      alt: "Random-selection diagnostic plotting AUROC and FPR95 against sparsity level, compared with the last-layer baseline.",
      caption:
        "Random-selection diagnostic from the paper, compared with the final-layer baseline (dashed). This plot is not Voyager’s headline result.",
    },
    evidence: {
      alt: "Recorded input images, routes, and supporting diagnostics from the paper.",
      caption: "Recorded routing examples from the paper. These are research diagnostics, not live browser predictions.",
    },
  };
  document.querySelectorAll("[data-figure]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.figure;
      document.querySelectorAll("[data-figure]").forEach((other) => {
        const chosen = other === button;
        other.classList.toggle("chosen", chosen);
        other.setAttribute("aria-pressed", String(chosen));
      });
      const map = $("#route-map");
      if (map && map.dataset.ready) {
        map.hidden = $(".route-help").hidden = key !== "routes";
        $(".evidence-frame").hidden = !map.hidden;
        if (!map.hidden) return;
      }
      $("#evidence-image").src = `assets/${key}.webp`;
      $("#evidence-image").alt = figures[key].alt;
      $("#figure-link").href = `assets/${key}.webp`;
      $("#evidence-caption").textContent = figures[key].caption;
    });
  });
  $("#copy-citation").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("#citation-text").textContent);
      $("#copy-status").textContent = "BibTeX copied.";
    } catch (error) {
      const range = document.createRange();
      range.selectNodeContents($("#citation-text"));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      $("#copy-status").textContent = "Citation selected. Press Ctrl+C or Command+C to copy.";
    }
  });
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealing");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 }
    );
    document
      .querySelectorAll(
        ".section h2,.section-intro>p,.case-heading h2,.case-heading p,.result-band .band-inner,.method-details details,.paper-figure,.results-toolbar,.results-reading>*,.evidence-index button,.evidence-frame,.scope>*,.resource-links a,.citation"
      )
      .forEach((el, i) => {
        el.style.setProperty("--delay", `${(i % 3) * 70}ms`);
        observer.observe(el);
      });
  }
})();
