(() => {
  "use strict";
  const study = document.getElementById("layer-evidence");
  if (!study) return;
  // SSB-Hard n01565345_1058.JPEG, frozen ViT-B/16, five-router ensemble.
  // Stored contributions are w_i * (score_i - threshold), in millionths.
  const terms = {
    12: {
      value: 1.7934245988726616,
      weight: 17 / 30,
      note: "responds most to blur on the bird’s body. It pushes the score toward acceptance, even though this species is outside the known classes.",
    },
    3: {
      value: 0.543193891644478,
      weight: 1 / 6,
      note: "responds most near the branch to the bird’s right. Its small positive contribution also favors acceptance.",
    },
    11: {
      value: -5.31173621614774,
      weight: 4 / 15,
      note: "responds most to blur across the lower branches and foliage. Its negative contribution outweighs both positive ones.",
    },
  };
  const buttons = [...study.querySelectorAll("[data-layer]")];
  const explanation = study.querySelector(".case-region");
  const toggle = study.querySelector(".case-ablate");
  const total = study.querySelector(".case-total");
  const signed = (n) => (n < 0 ? "−" : "+") + Math.abs(n).toFixed(2);
  let without11 = false;
  // Keep the pre-rendered WebPs until all three overlays and their common crop are ready.
  async function loadSensitivity() {
    const holder = study.querySelector(".case-map");
    const photo = study.querySelector(".case-images figure:first-child img").cloneNode(false);
    photo.alt = "";
    photo.loading = "eager";
    const [run] = await Promise.all([window.VoyagerBlurMap.load("bird-win"), photo.decode()]);
    const overlays = [...holder.querySelectorAll("img[data-blur]")].map((fallback) => {
      const layer = fallback.dataset.blur;
      const { overlay } = window.VoyagerBlurMap.measure(run, Number(layer));
      overlay.dataset.blur = layer;
      overlay.setAttribute("role", "img");
      overlay.setAttribute("aria-label", fallback.alt);
      overlay.setAttribute("aria-hidden", fallback.getAttribute("aria-hidden"));
      return overlay;
    });
    holder.replaceChildren(photo, ...overlays);
  }
  if (window.VoyagerBlurMap) {
    loadSensitivity().catch((error) => console.warn("Using the pre-rendered sensitivity maps.", error.message));
  }
  function show(layer) {
    for (const btn of buttons) btn.setAttribute("aria-pressed", String(btn.dataset.layer === layer));
    for (const img of study.querySelectorAll("[data-blur]")) img.setAttribute("aria-hidden", String(img.dataset.blur !== layer));
    study.querySelector("#case-map-label").textContent = "Layer " + layer + " · Blur sensitivity";
    const name = document.createElement("strong");
    name.textContent = "Layer " + layer;
    explanation.replaceChildren(name, " " + terms[layer].note);
  }
  for (const button of buttons) button.addEventListener("click", () => show(button.dataset.layer));
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    without11 = !without11;
    const weight = without11 ? terms[12].weight + terms[3].weight : 1;
    let margin = 0;
    for (const button of buttons) {
      const layer = button.dataset.layer;
      const skip = without11 && layer === "11";
      const share = skip ? 0 : terms[layer].value / weight;
      margin += share;
      button.disabled = skip;
      button.querySelector("b").textContent = skip ? "Off" : signed(share);
      button.querySelector("i").style.setProperty("--extent", (Math.abs(share) / 11.4) * 100 + "%");
    }
    study.classList.toggle("without-11", without11);
    total.querySelector("span").textContent = without11 ? "Without layer 11" : "Voyager";
    total.querySelector("b").textContent = margin < 0 ? "Rejected" : "Accepted";
    total.querySelector("strong").textContent = signed(margin);
    toggle.textContent = without11 ? "Restore layer 11" : "Remove layer 11";
    show(without11 ? "12" : "11");
    if (without11) {
      explanation.textContent =
        "With only layers 12 and 3, the bird passes as familiar. We rescaled their weights to sum to one and kept Voyager’s threshold fixed.";
    }
  });

  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const once = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("entered");
          once.unobserve(entry.target);
        });
      },
      { threshold: 0.18 }
    );
    once.observe(study.querySelector(".case-terms"));
    once.observe(document.querySelector(".rose-images"));
  }
})();
