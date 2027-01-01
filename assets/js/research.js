/* Nine receding contours drawn with the same punctuation as the portrait.
 * Redraw on demand only. No timer or motion when the page is at rest. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var detach;

  function mount() {
    if (detach) detach();
    detach = null;
    var section = document.querySelector("#research.descent");
    if (!section) return;
    var canvas = section.querySelector(".depth-field");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var rows = Array.from(section.querySelectorAll(".depth-row"));
    var frame,
      hover = -1;
    var phase = 0,
      target = 0,
      emphasis = -1;
    var previous = 0,
      visible = false;
    var rings = [];
    for (var i = 0; i < 9; i++) {
      var depth = i / 8;
      var radius = 458 * Math.pow(1 - depth, 1.16) + 47;
      var count = Math.round((2 * Math.PI * radius) / 14);
      var marks = [];
      for (var n = 0; n < count; n++) {
        var angle = (n / count) * Math.PI * 2;
        var seed = Math.sin(n * 45.113 + i * 44.92);
        marks.push({ angle: angle, opacity: 0.84 + 0.14 * seed, char: seed > 0.89 ? "+" : seed > 0.36 ? ":" : seed > -0.4 ? "·" : "." });
      }
      rings.push({ r: radius, y: 236 + 618 * (1 - Math.pow(1 - depth, 1.36)), marks: marks });
    }

    function paint(compact) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = compact ? "32px monospace" : '21px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#c6a87d";
      rings.forEach(function (ring, k) {
        var distance = Math.abs(k - emphasis);
        var tone = 0.59 - k * 0.04 + (emphasis >= 0 ? Math.max(0, 1 - distance) * 0.34 : 0);
        var shift = phase * (0.28 + k * 0.044);
        ring.marks.forEach(function (mark, n) {
          if (compact && n % 2) return;
          var theta = mark.angle + shift;
          var front = Math.sin(theta);
          var x = 560 + ring.r * Math.cos(theta);
          var y = ring.y + ring.r * 0.31 * front + (phase - 0.5) * (24 - k * 5);
          ctx.globalAlpha = tone * mark.opacity * (0.78 + front * 0.22);
          ctx.fillText(mark.char, x, y);
        });
      });
    }

    function render(now) {
      frame = null;
      var dt = Math.min(0.06, (now - previous) / 1000);
      previous = now;
      var focus = document.activeElement ? rows.indexOf(document.activeElement.closest(".depth-row")) : -1;
      var index = hover < 0 ? focus : hover;
      var pos = canvas.getBoundingClientRect();
      var scroll = Math.max(0, Math.min(1, (innerHeight - pos.top) / (innerHeight + pos.height)));
      target = reduced.matches ? 0.5 : scroll;
      var ring = index >= 0 ? Math.round((index * 8) / Math.max(1, rows.length - 1)) : -1;
      if (reduced.matches || Math.abs(phase - target) < 0.002) phase = target;
      else phase += (target - phase) * (1 - Math.exp(-9 * dt));
      emphasis = ring;
      paint(pos.width < 205);
      if (phase !== target) request();
    }
    function request() {
      if (visible && !frame) frame = requestAnimationFrame(render);
    }
    function point(event) {
      hover = event.type === "pointerover" && event.pointerType !== "touch" ? rows.indexOf(event.target.closest(".depth-row")) : -1;
      request();
    }

    var observer;
    if (window.IntersectionObserver) {
      observer = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        request();
      });
      observer.observe(canvas);
    } else {
      visible = true;
      request();
    }
    function scrollUpdate() {
      if (!reduced.matches) request();
    }
    window.addEventListener("scroll", scrollUpdate, { passive: true });
    window.addEventListener("resize", request);
    reduced.addEventListener("change", request);
    var events = ["pointerover", "pointerleave", "focusin", "focusout"];
    events.forEach(function (type) {
      section.addEventListener(type, point);
    });
    detach = function () {
      if (observer) observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scrollUpdate);
      window.removeEventListener("resize", request);
      reduced.removeEventListener("change", request);
      events.forEach(function (type) {
        section.removeEventListener(type, point);
      });
    };
  }
  mount();
  document.addEventListener("atelier:navigated", mount);
})();
