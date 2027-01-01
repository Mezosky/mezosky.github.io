(() => {
  "use strict";
  const base = "assets/routes/";
  const runs = new Map();
  let info;
  async function read(file, type) {
    const response = await fetch(base + file);
    if (!response.ok) throw Error("Missing measurement");
    return response[type]();
  }

  async function load(id) {
    if (!info)
      info = read("layers.json", "json").catch((error) => {
        info = null;
        throw error;
      });
    const [data, bytes] = await Promise.all([info, read(id + ".bin", "arrayBuffer")]);
    const photo = data.photos[id];
    if (!photo || bytes.byteLength !== 2026 * 12 * 4) throw Error("Incomplete measurement");
    const view = new DataView(bytes);
    const samples = new Float32Array(bytes.byteLength / 4);
    for (let i = 0; i < samples.length; i++) samples[i] = view.getFloat32(i * 4, true);
    if (!samples.every(Number.isFinite)) throw Error("Invalid scores");

    // Preserve the actual route widths. Counting votes alone would give the
    // wrong weights when one router picks two layers and another picks six.
    const terms = photo.scores.map((score, index) => {
      const selected = photo.routes.filter((route) => route.includes(index + 1));
      const weight = selected.reduce((w, route) => w + 1 / route.length, 0) / photo.routes.length;
      return { votes: selected.length, value: weight * (score - data.threshold) * 1e6 };
    });
    return {
      terms,
      samples,
      maps: new Map(),
      rejected: terms.reduce((s, t) => s + t.value, 0) < 0,
      baseline: photo.scores[11] < data.lastThreshold,
    };
  }
  function request(id) {
    if (!runs.has(id))
      runs.set(
        id,
        load(id).catch((error) => {
          runs.delete(id);
          throw error;
        })
      );
    return runs.get(id);
  }
  const signed = (x) => (x === 0 ? "0" : (x < 0 ? "−" : "+") + Math.abs(x).toFixed(2));

  const template = document.createElement("template");
  template.innerHTML = `
    <div class="atlas">
      <div class="atlas-photo">
        <button type="button" class="atlas-wipe" aria-pressed="false" aria-label="Show original photo">
          <img width="224" height="224" alt=""/>
          <canvas width="224" height="224" aria-hidden="true"></canvas>
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.4"/></svg>
            <b>Original</b>
          </span>
        </button>
        <div class="atlas-scale direction-key"><span>More OOD</span><i aria-hidden="true"></i><span>More ID</span></div>
      </div>
      <div class="atlas-info">
        <p class="atlas-loading" aria-live="polite">Loading layer maps…</p>
        <div class="atlas-data" hidden>
          <div class="atlas-head"><label for="atlas-layer"></label><span></span></div>
          <div class="atlas-track">
            <div class="atlas-bars" role="group" aria-label="Layer contributions to the Voyager margin"></div>
            <input type="range" min="1" max="12" step="1" id="atlas-layer" aria-describedby="atlas-note"/>
          </div>
          <p class="atlas-share" aria-live="polite" aria-atomic="true"><strong></strong> <span></span></p>
          <div class="atlas-results">
            <div><span>Last layer alone</span><b></b></div>
            <div><span>Voyager</span><b></b></div>
          </div>
          <p id="atlas-note">This photo is OOD. Teal favors rejection and orange favors acceptance.</p>
          <details>
            <summary>How to read the map</summary>
            <p>We blurred a 48 × 48 patch at 2,025 positions. Teal marks regions where blurring raised this layer’s ID score. Orange marks where it fell. We average the differences over each pixel. The midpoint means no net change. White outlines the strongest 10% of responses on this map.</p>
            <p>The map shows the layer’s response even when no router selected it. Bars show each layer’s weighted contribution to Voyager’s margin. Positive values favor ID and negative values favor OOD. The last layer alone uses its own threshold. Layer 12 is always selected.</p>
          </details>
        </div>
      </div>
    </div>`;
  async function show(stage, source, current) {
    const element = template.content.firstElementChild.cloneNode(true);
    const $ = (s) => element.querySelector(s);
    const img = $("img");
    img.alt = source.alt;
    img.src = source.src;
    const id = new URL(source.src).pathname.split("/").pop().split(".")[0];
    const photo = $(".atlas-wipe");
    const depth = $("#atlas-layer");
    const pen = $("canvas").getContext("2d");
    const main = document.getElementById("route-depth");
    const bars = $(".atlas-bars");
    stage.replaceChildren(element);
    stage.scrollTop = 0;
    photo.disabled = true;

    function original(on) {
      photo.setAttribute("aria-pressed", String(on));
      photo.setAttribute("aria-label", on ? "Show layer map" : "Show original photo");
      $(".atlas-wipe b").textContent = on ? "Show map" : "Original";
      $(".atlas-scale").style.visibility = on ? "hidden" : "visible";
    }
    photo.onclick = () => original(photo.getAttribute("aria-pressed") !== "true");
    let run;
    try {
      [run] = await Promise.all([request(id), img.decode()]);
      if (!element.isConnected) return;
      const counts = source.dataset.votes.split(/\s+/).map(Number);
      if (counts.length !== 11 || counts.some((count, i) => count !== run.terms[i].votes)) throw Error("Plot mismatch");
    } catch (error) {
      if (!element.isConnected) return;
      $(".atlas-loading").textContent = "The layer maps could not load. Reopen this photo to try again.";
      original(true);
      $(".atlas-wipe b").textContent = "Original";
      return;
    }
    const size = Math.max(...run.terms.map((t) => Math.abs(t.value)));
    for (const [i, t] of run.terms.entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.side = t.votes ? (t.value < 0 ? "ood" : "id") : "unused";
      const label = "Layer " + (i + 1) + ", " + (t.votes ? signed(t.value) + " millionths" : "unused");
      button.setAttribute("aria-label", label);
      button.title = label;
      button.style.setProperty("--height", (t.votes ? (Math.abs(t.value) / size) * 46 : 0) + "%");
      button.append(document.createElement("i"), String(i + 1));
      button.onclick = () => select(i + 1);
      bars.appendChild(button);
    }
    $(".atlas-results")
      .querySelectorAll("b")
      .forEach((b, i) => {
        const reject = i === 0 ? run.baseline : run.rejected;
        b.textContent = reject ? "Reject · Correct" : "Accept · Error";
        b.dataset.correct = String(reject);
      });
    function select(n) {
      const t = run.terms[n - 1];
      current.layer = n;
      depth.value = String(n);
      const label = "Layer " + n;
      const votes = t.votes + " of 5 routers";
      $(".atlas-head label").textContent = label;
      $(".atlas-head span").textContent = votes;
      depth.setAttribute("aria-valuetext", label + ", " + votes);
      depth.style.setProperty("--filled", ((n - 1) * 100) / 11 + "%");
      [...bars.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === n - 1)));
      $(".atlas-share strong").textContent = t.votes ? signed(t.value) + " × 10⁻⁶" : "Unused";
      $(".atlas-share strong").dataset.side = bars.children[n - 1].dataset.side;
      $(".atlas-share span").textContent = !t.votes
        ? "Zero contribution to this decision."
        : t.value < 0
          ? "toward rejection (OOD)"
          : "toward acceptance (ID)";
      original(false);
      const result = window.VoyagerBlurMap.layerMap(run, n);
      pen.clearRect(0, 0, 224, 224);
      pen.drawImage(result.overlay, 0, 0);
      // The parent figure plots only the optional layers.
      if (n < 12 && main.value !== depth.value) {
        main.value = depth.value;
        main.dispatchEvent(new Event("input"));
      }
    }
    depth.oninput = () => select(Number(depth.value));
    select(current.layer);
    $(".atlas-loading").hidden = true;
    $(".atlas-data").hidden = false;
    photo.disabled = false;
  }
  window.VoyagerRoutes = { show };
})();
