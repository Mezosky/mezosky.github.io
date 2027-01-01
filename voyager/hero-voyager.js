// The five arcs count router selections. Color encodes the sign of the layer's
// contribution to the recorded ensemble margin, independent of that count.
(() => {
  "use strict";
  const root = document.querySelector(".hero-recorded");
  if (!root) return;
  const $ = (selector) => root.querySelector(selector);
  const cases = JSON.parse($("#hero-example-data").textContent);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const buttons = root.querySelectorAll("[data-hero-example]");
  const image = $("#hero-image");
  const lens = $(".orbit-lens");
  const canvas = $("canvas");
  const hint = $("#orbit-hint");
  const status = $("#hero-example-announcement");
  // Old links to the expandable section now open the same photo in the figure.
  function routeOldLink() {
    if (location.hash !== "#demo") return;
    const url = new URL(location.href);
    url.hash = "examples";
    if (!url.searchParams.has("example")) url.searchParams.set("example", "routing-win");
    history.replaceState(history.state, "", url);
    return true;
  }
  routeOldLink();
  const requested = new URLSearchParams(location.search).get("example");
  const initial = cases.findIndex((item) => item.id === requested);
  let index,
    layer,
    timer,
    mapVersion = 0,
    imageVersion = 0,
    stopped = initial >= 0;

  function stop() {
    stopped = true;
    clearInterval(timer);
    imageVersion++;
  }

  // Rotate an entire sector, including its button, around the photo.
  // Counter-rotate the label to keep all twelve numbers upright.
  function sector(_, i) {
    const b = document.createElement("button");
    const n = i + 1;
    b.type = "button";
    b.className = "orbit-sector";
    b.dataset.heroLayer = n;
    b.style.setProperty("--angle", (i / 11 - 0.5) * 260 + "deg");
    const label = document.createElement("span");
    label.textContent = n;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 86");
    svg.setAttribute("aria-hidden", "true");
    const segments = [];
    for (let j = 0; j < 5; j++) {
      const r = 142 + j * 8;
      const dx = r * Math.sin(0.164);
      const y = 220 - r * Math.cos(0.164);
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", "M" + (32 - dx) + " " + y + "a" + r + " " + r + " 0 0 1 " + 2 * dx + " 0");
      svg.append(path);
      segments.push(path);
    }
    b.append(svg, label);
    b.addEventListener("click", () => {
      stop();
      inspect(n, n !== layer || lens.getAttribute("aria-pressed") === "false");
    });
    b.addEventListener("keydown", (e) => {
      const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (!delta) return;
      e.preventDefault();
      const next = (i + delta + 12) % 12;
      dial[next].b.focus({ preventScroll: true });
      inspect(next + 1, true);
    });
    $(".orbit-controls").append(b);
    return { b, segments };
  }
  const dial = Array.from({ length: 12 }, sector);

  function describe(item, i) {
    const votes = item.votes[i];
    return {
      heading: "Layer " + (i + 1) + (votes ? " favors " + (item.parts[i] < 0 ? "OOD" : "ID") : " unused"),
      count: "Selected by " + votes + " of 5 routers",
    };
  }

  async function inspect(n, showMap) {
    layer = n;
    const version = ++mapVersion;
    const item = cases[index];
    const active = dial[n - 1].b;
    dial.forEach(({ b }) => b.setAttribute("aria-pressed", String(b === active)));
    const { heading, count } = describe(item, n - 1);
    $("#orbit-direction").textContent = heading;
    $("#orbit-direction").dataset.tone = active.dataset.tone;
    $("#orbit-count").textContent = count;
    canvas.hidden = true;
    lens.setAttribute("aria-pressed", String(showMap));
    lens.setAttribute("aria-label", item.alt + (showMap ? ". Show original photo" : ". Show layer " + n + " evidence"));
    hint.textContent = "Tap a layer for its map";
    if (!showMap) return;
    hint.textContent = "Loading map…";
    try {
      const run = await window.VoyagerBlurMap.load(item.id);
      if (version !== mapVersion) return;
      const { overlay } = window.VoyagerBlurMap.measure(run, n, true);
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, 224, 224);
      ctx.drawImage(overlay, 0, 0);
      canvas.hidden = false;
      hint.textContent = "Tap photo for original";
      status.textContent = heading + ". " + count + ". The map shows how blurring regions affects this layer’s score.";
    } catch (error) {
      if (version !== mapVersion) return;
      inspect(n, false);
      hint.textContent = "Map unavailable";
    }
  }

  function render(next, manual) {
    const item = cases[next];
    index = next;
    image.src = item.image;
    image.alt = item.alt;
    $("#hero-case-title").textContent = item.label;
    $("#hero-source").textContent = item.source;
    $("#hero-reference").textContent = item.reference;
    function verdict(id, decision) {
      const label = decision.replace("-like", "");
      const correct = label === item.reference;
      const target = $(id);
      target.dataset.correct = String(correct);
      target.querySelector("b").textContent = label;
      const mark = target.querySelector("span");
      mark.textContent = correct ? "✓" : "×";
      target.querySelector("small").replaceChildren(mark, correct ? " Correct" : " Incorrect");
    }
    verdict("#hero-last", item.baseline);
    verdict("#hero-ensemble", item.decision);
    if (manual) {
      const url = new URL(location.href);
      url.searchParams.set("example", item.id);
      history.replaceState(history.state, "", url);
    }
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.heroExample === item.id)));
    if (!motion.matches && image.animate)
      image.animate(
        [
          { opacity: 0.45, transform: "scale(1.045)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 380, easing: "ease-out" }
      );
    let strongest = 0;
    dial.forEach(({ b, segments }, i) => {
      const { heading, count } = describe(item, i);
      b.setAttribute("aria-label", heading + ", " + count + ". Toggle regional evidence");
      b.dataset.tone = !item.votes[i] ? "unused" : item.parts[i] < 0 ? "ood" : "id";
      segments.forEach((path, j) => {
        const used = j < item.votes[i];
        path.classList.toggle("used", used);
        if (used && !motion.matches && path.animate)
          path.animate([{ opacity: 0.08 }, { opacity: 1 }], { duration: 310, delay: i * 28 + j * 37, fill: "backwards" });
      });
      if (i < 11 && Math.abs(item.parts[i]) > Math.abs(item.parts[strongest])) strongest = i;
    });
    inspect(strongest + 1, false);
    if (manual)
      status.textContent = item.alt + ". True label " + item.reference + ". Last layer " + item.baseline + ". Voyager " + item.decision + ".";
  }
  function select(next, manual) {
    if (manual) stop();
    const token = ++imageVersion;
    const photo = new Image();
    photo.onload = () => {
      if (token === imageVersion) render(next, manual);
    };
    photo.onerror = () => {
      if (token === imageVersion) status.textContent = "Photo unavailable. Try another example.";
    };
    photo.src = cases[next].image;
  }
  buttons.forEach((b, i) => {
    b.disabled = false;
    b.addEventListener("click", () => select(i, true));
  });
  lens.disabled = false;
  lens.addEventListener("click", () => {
    stop();
    inspect(layer, lens.getAttribute("aria-pressed") === "false");
  });
  $(".hero-example-picker").disabled = false;
  root.addEventListener("focusin", stop);
  window.addEventListener("hashchange", () => {
    if (!routeOldLink()) return;
    const id = new URLSearchParams(location.search).get("example");
    select(
      Math.max(
        0,
        cases.findIndex((item) => item.id === id)
      ),
      true
    );
    root.scrollIntoView({ block: "start" });
  });
  function automatic() {
    clearInterval(timer);
    if (motion.matches || stopped) return;
    timer = setInterval(() => {
      if (!document.hidden && root.getBoundingClientRect().bottom > 0) select((index + 1) % cases.length, false);
    }, 7500);
  }
  render(initial >= 0 ? initial : cases.findIndex((item) => item.id === "puffin-win"), false);
  motion.addEventListener("change", automatic);
  automatic();
})();
