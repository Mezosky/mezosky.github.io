/* Four deliberate taps reveal a LinkedIn calling card. Keep the card
 * outside the page shell and bind each new heading after soft navigation. */
(function () {
  "use strict";
  var card = document.querySelector("dialog.calling-card");
  if (!card || !card.showModal) return;
  var profile = card.querySelector(".calling-card__profile").href;
  var share = card.querySelector("[data-card-share]");
  var copy = card.querySelector("[data-card-copy]");
  var label = copy.querySelector("span");
  var manual = card.querySelector("input");
  var restore;
  var count = 0;
  var previous;
  var last;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var request, waves, sky, horizon;

  // The same engraved sea as the publication sleeve, with the title
  // replaced by the profile and a clear scan area.
  function stars() {
    var field = card.querySelector(".calling-card__sky");
    var w = field.clientWidth,
      h = field.clientHeight;
    if (!w || !h) return;
    var density = Math.min(2, window.devicePixelRatio || 1);
    if (field.width === Math.round(w * density) && field.height === Math.round(h * density) && sky) return;
    field.width = Math.round(w * density);
    field.height = Math.round(h * density);
    sky = field.getContext("2d");
    if (!sky) return;
    sky.scale(density, density);
    var seed = 27;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    for (var i = 0; i < 2000; i++) {
      sky.fillStyle = i % 4 ? "#f7dfb9" : "#b0c4d9";
      sky.globalAlpha = 0.15 + 0.68 * random();
      sky.beginPath();
      sky.arc(w * random(), h * random(), 0.12 + 0.55 * Math.pow(random(), 5), 0, 2 * Math.PI);
      sky.fill();
    }
    sky.fillStyle = "#fbe6bc";
    sky.globalAlpha = 1;
    [
      [66, 103, 7],
      [513, 233, 5],
      [459, 68, 3],
      [54, 455, 4],
      [529, 620, 8],
      [95, 768, 7],
      [441, 754, 4],
    ].forEach(function (star) {
      sky.save();
      sky.translate((star[0] * w) / 580, (star[1] * h) / 960);
      sky.scale(0.71 * star[2], 0.96 * star[2]);
      sky.beginPath();
      sky.moveTo(0, -1);
      for (var j = 0; j < 4; j++) {
        sky.quadraticCurveTo(0, 0, 1, 0);
        sky.rotate(Math.PI / 2);
      }
      sky.fill();
      sky.restore();
    });
  }

  function prepareArt() {
    if (waves || !window.atelierSleeves || !window.atelierSleeves.waves) return;
    horizon = card.querySelector(".calling-card__sea canvas").getContext("2d");
    if (!horizon) return;
    horizon.translate(0, -296);
    waves = window.atelierSleeves.waves(horizon, horizon.canvas);
  }

  function sync() {
    cancelAnimationFrame(request);
    if (!card.open || document.hidden) return;
    stars();
    if (!waves) return;
    var start = performance.now(),
      last = 0;
    function paint(now) {
      if (!last || now - last >= 40) {
        horizon.clearRect(0, 296, 960, 448);
        waves((now - start) / 1000);
        last = now;
      }
      if (!reduced.matches) request = requestAnimationFrame(paint);
    }
    paint(start);
  }
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  window.addEventListener("resize", sync);

  function reset() {
    count = 0;
    previous = null;
  }

  function surface(event) {
    var node = event.target;
    if (node.closest(".about-heading h1")) return "name";
    if (!document.body.classList.contains("atelier-home")) return null;
    if (node.closest(".atelier-brand")) {
      // A link to the current page would otherwise reload between taps.
      event.preventDefault();
      if (window.scrollY > 0) window.scrollTo(0, 0);
      return "brand";
    }
    if (node.closest("#atelier-hero-name")) return "name";
    if (node.closest("a, button, input, [role='button'], dialog, canvas, [data-entry], .atelier-dock, .atelier-section, header, footer")) return null;
    if (node.closest(".atelier-hero")) return "cover";
    // Wide screens have gutters outside the content column.
    if (node === document.body || node.matches("[data-atelier-build], div.atelier-home")) {
      var hero = document.querySelector(".atelier-hero");
      if (hero) {
        var bounds = hero.getBoundingClientRect();
        if (event.clientY >= bounds.top && event.clientY < bounds.bottom) return "cover";
      }
    }
    return null;
  }

  function countPress(event) {
    if (
      card.open ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey ||
      document.documentElement.classList.contains("has-entry-open") ||
      document.body.classList.contains("is-page-leaving")
    ) {
      reset();
      return;
    }
    var area = surface(event);
    if (!area) return reset();
    var now = performance.now();
    if (area !== previous || now - last > 750) reset();
    last = now;
    previous = area;
    if (++count !== 4) return;
    reset();
    card.showModal();
    prepareArt();
    sync();
  }

  // Register a real click target on the non-interactive hero for mobile Safari.
  function bindCover() {
    var hero = document.querySelector(".atelier-hero, .about-heading h1");
    if (hero) hero.addEventListener("click", countPress);
  }
  bindCover();
  document.addEventListener("click", function (event) {
    if (!event.target.closest(".atelier-hero, .about-heading h1")) countPress(event);
  });
  window.addEventListener("scroll", reset, { passive: true });
  document.addEventListener("pointercancel", reset);
  document.addEventListener("visibilitychange", reset);
  document.addEventListener("atelier:navigated", function () {
    reset();
    if (card.open) card.close();
    bindCover();
  });
  card.querySelector(".calling-card__close").addEventListener("click", function () {
    card.close();
  });
  card.addEventListener("click", function (event) {
    if (event.target === card) card.close();
  });
  card.addEventListener("close", function () {
    cancelAnimationFrame(request);
    window.clearTimeout(restore);
    label.textContent = window.atelierText("profile.copy", "Copy link");
    manual.hidden = true;
    reset();
  });

  function showLink() {
    if (!card.open) return;
    manual.value = profile;
    manual.hidden = false;
    manual.focus();
    manual.select();
  }
  function copyLink() {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return showLink();
    navigator.clipboard.writeText(profile).then(function () {
      if (!card.open) return;
      window.clearTimeout(restore);
      label.textContent = window.atelierText("profile.copied", "Copied");
      restore = window.setTimeout(function () {
        label.textContent = window.atelierText("profile.copy", "Copy link");
      }, 2000);
    }, showLink);
  }
  copy.addEventListener("click", copyLink);
  if (navigator.share) {
    share.hidden = false;
    share.addEventListener("click", function () {
      navigator
        .share({ title: window.atelierText("profile.shareTitle", "Ignacio Meza de la Jara on LinkedIn"), url: profile })
        .catch(function (error) {
          if (error.name !== "AbortError") showLink();
        });
    });
  }
})();
