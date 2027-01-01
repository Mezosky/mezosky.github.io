/* Recorded image examples replace the looping rocket. No inference runs here. */
(function () {
  "use strict";
  var root = document.querySelector(".hero-recorded");
  if (!root) return;
  var cases = JSON.parse(root.querySelector("#hero-example-data").textContent);
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var index = 0,
    request = 0,
    timer,
    interacted = false;
  var buttons = root.querySelectorAll("[data-hero-example]");
  var image = root.querySelector("#hero-image");
  var under = root.querySelector("#hero-image-under");
  function $(selector) {
    return root.querySelector(selector);
  }
  function showTrace(example) {
    var route = root.querySelector(".hero-traces");
    route.replaceChildren();
    example.layers.forEach(function (n, index) {
      var dot = root.querySelector('[data-hero-layer="' + n + '"] circle');
      var x = Number(dot.getAttribute("cx")),
        y = Number(dot.getAttribute("cy"));
      var line = document.createElementNS("http://www.w3.org/2000/svg", "path");
      line.setAttribute("d", "M" + x + "," + y + "L300 254");
      line.setAttribute("pathLength", "1");
      line.style.animationDelay = index * 55 + "ms";
      route.appendChild(line);
    });
    $("#hero-reference").textContent = example.reference;
    $("#hero-expected").textContent = example.reference === "ID" ? "Accept" : "Reject";
    function showDecision(id, decision) {
      $(id).textContent = decision;
      const correct = decision === example.reference + "-like";
      const note = $(id).nextElementSibling;
      note.textContent = correct ? "✓ Correct" : "✕ Incorrect";
      $(id).dataset.correct = note.dataset.correct = String(correct);
    }
    showDecision("#hero-last", example.baseline);
    showDecision("#hero-ensemble", example.decision);
    $("#trace-link").href = "demo/?example=" + example.id;
  }
  showTrace(cases[0]);
  function stopAutomatic() {
    interacted = true;
    clearInterval(timer);
  }
  function select(next, manual) {
    var token = ++request;
    var example = cases[next];
    if (manual) stopAutomatic();
    var preload = new Image();
    preload.onload = function () {
      if (token !== request) return;
      index = next;
      under.setAttribute("href", image.getAttribute("href"));
      image.getAnimations().forEach(function (animation) {
        animation.cancel();
      });
      image.setAttribute("href", example.image);
      if (!motion.matches)
        image.animate(
          [
            { opacity: 0, transform: "scale(1.025)" },
            { opacity: 1, transform: "scale(1)" },
          ],
          { duration: 420, easing: "ease-out" }
        );
      $("#hero-image-name").textContent = example.label + " · " + example.source;
      $("#hero-case-title").textContent = example.title;
      showTrace(example);
      $("#hero-visual-title").textContent = example.alt + " and selected CLIP layers";
      $("#hero-visual-description").textContent =
        "Router 1 of 5 selects layers " + example.layers.join(", ") + ". Positions follow layer order; all CLIP layers are computed.";
      root.querySelectorAll("[data-hero-layer]").forEach(function (node) {
        var selected = example.layers.indexOf(Number(node.dataset.heroLayer)) !== -1;
        node.classList.toggle("is-selected", selected);
        node.querySelector("circle").setAttribute("r", selected ? "10" : "6");
        if (selected && !motion.matches) node.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 500, easing: "ease-out" });
      });
      buttons.forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.dataset.heroExample === example.id));
      });
      if (manual)
        $("#hero-example-announcement").textContent =
          example.alt +
          ". Router 1 selects layers " +
          example.layers.join(", ") +
          ". Last layer " +
          example.baseline +
          ". " +
          $("#hero-last").nextElementSibling.textContent +
          ". Voyager " +
          example.decision +
          ". " +
          $("#hero-ensemble").nextElementSibling.textContent +
          ". Ground truth " +
          example.reference +
          ".";
    };
    preload.onerror = function () {
      if (token === request) clearInterval(timer);
    };
    preload.src = example.image;
  }
  buttons.forEach(function (button, i) {
    button.disabled = false;
    button.addEventListener("click", function () {
      select(i, true);
    });
    button.addEventListener("focus", stopAutomatic);
  });
  $("#trace-link").addEventListener("focus", stopAutomatic);
  $("#trace-link").addEventListener("pointerenter", stopAutomatic);
  $(".hero-example-picker").disabled = false;
  function automatic() {
    clearInterval(timer);
    if (motion.matches || interacted) return;
    timer = setInterval(function () {
      if (!document.hidden) select((index + 1) % cases.length, false);
    }, 7500);
  }
  motion.addEventListener("change", function () {
    if (motion.matches)
      root.querySelectorAll("svg *").forEach(function (node) {
        node.getAnimations().forEach(function (animation) {
          animation.cancel();
        });
      });
    automatic();
  });
  cases.forEach(function (example) {
    var preload = new Image();
    preload.src = example.image;
  });
  automatic();
})();
