(() => {
  if (!window.HTMLDialogElement || !window.HTMLDialogElement.prototype.showModal) return;

  const dialog = document.createElement("dialog");
  dialog.className = "wg-viewer";
  dialog.setAttribute("aria-labelledby", "wg-title");
  dialog.innerHTML = `
    <div class="wg-bar">
      <h2 id="wg-title"></h2>
      <button type="button" aria-label="Close gallery" autofocus>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19L19 5"/></svg>
      </button>
    </div>
    <div class="wg-stage"></div>
    <div class="wg-navigation">
      <button type="button" aria-label="Previous">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8"/></svg>
      </button>
      <span role="status" aria-atomic="true"></span>
      <button type="button" aria-label="Next">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18m-8-8 8 8-8 8"/></svg>
      </button>
    </div>`;
  document.body.append(dialog);
  const [close, previous, next] = dialog.querySelectorAll("button");
  const stage = dialog.querySelector(".wg-stage");
  const status = dialog.querySelector("[role=status]");
  let current, opener;

  function photo(original) {
    const figure = document.createElement("figure");
    const img = new Image();
    img.src = original.src;
    img.alt = original.alt;
    const source = original.closest("figure");
    const credit = source && source.querySelector("figcaption");
    const caption = credit ? credit.cloneNode(true) : document.createElement("figcaption");
    // Keep attribution links live without duplicating IDs used by the plot.
    caption.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    if (!source) caption.textContent = original.alt;
    if (original.closest(".retrieval-strip")) caption.firstChild.textContent = original.alt;
    const set = original.closest(".route-set");
    if (set) caption.prepend(set.querySelector("h4").textContent + " · ");
    if (current.pair) figure.append(source.querySelector("strong").cloneNode(true));
    figure.append(img, caption);
    return figure;
  }

  function render() {
    const { images, index, pair, routes } = current;
    dialog.classList.toggle("wg-routes", routes);
    dialog.classList.toggle("wg-pair", pair);
    if (pair) {
      const metric = document.querySelector(".wc-pair-result").cloneNode(true);
      metric.className = "wg-similarity";
      metric.removeAttribute("role");
      stage.replaceChildren(...images.map(photo), metric);
      status.textContent = document.querySelector("#wc-pair-index").textContent;
    } else {
      if (routes) {
        const image = images[index];
        const group = image.closest(".route-set").querySelector("h4").textContent;
        dialog.querySelector("#wg-title").textContent = group + " · " + image.alt;
        window.VoyagerRoutes.show(stage, image, current);
      } else stage.replaceChildren(photo(images[index]));
      status.textContent = `${index + 1} of ${images.length}`;
    }
  }

  function move(step) {
    if (current.pair) {
      // Navigate the same pair on the page so graph markers follow the viewer.
      document.getElementById(step > 0 ? "wc-next" : "wc-previous").click();
    } else {
      const n = current.images.length;
      current.index = (current.index + step + n) % n;
    }
    render();
  }

  close.onclick = () => dialog.close();
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  dialog.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches("input")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    stage.replaceChildren();
    opener.focus({ preventScroll: true });
  });

  for (const [selector, title, pair] of [
    [".retrieval-strip", "From ImageNet to WebContEX", false],
    [".ctx-gallery", "WebContEX · Figure C.1", false],
    ["#photo-routes", "Routed examples · Figure Q.1", false],
    [".wc-samples", "ImageNet and WebContEX", true],
  ]) {
    const group = document.querySelector(selector);
    if (!group) continue;
    const images = [...group.querySelectorAll("img")];
    const routes = selector === "#photo-routes" && Boolean(window.VoyagerRoutes);
    images.forEach((image, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "wg-thumb";
      button.setAttribute("aria-haspopup", "dialog");
      button.innerHTML = `<span>${routes ? "Explore layers for" : pair ? "Enlarge image pair" : "Enlarge image"} </span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7"/></svg>`;
      image.before(button);
      button.append(image);
      button.onclick = () => {
        opener = button;
        current = { images, index, pair, routes };
        if (routes) current.layer = Number(document.querySelector("#route-depth").value);
        dialog.classList.toggle("wg-context", selector === ".ctx-gallery" || (selector === "#photo-routes" && !routes));
        dialog.querySelector("#wg-title").textContent = title;
        render();
        dialog.showModal();
      };
    });
    group.classList.add("wg-ready");
  }
})();
