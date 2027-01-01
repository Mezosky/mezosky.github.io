// Training sweep from the camera-ready paper, plots/weboe_proportion.tex.
// The source uses a logarithmic x axis and a range across four nested subsamples.
(() => {
  const section = document.querySelector(".wc-scale");
  if (!section) return;
  const points = section.querySelector(".wc-scale-points");
  const buttons = [...points.querySelectorAll("button")];
  const caption = section.querySelector("figcaption");
  function select(button) {
    for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
    caption.textContent = button.getAttribute("aria-label");
  }
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => select(button));
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") select(button);
    });
    button.addEventListener("focus", () => select(button));
    button.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      buttons[(index + step + buttons.length) % buttons.length].focus();
    });
  });
  points.hidden = false;
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          section.classList.add("wc-scale-draw");
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(section.querySelector("figure"));
  }
})();
