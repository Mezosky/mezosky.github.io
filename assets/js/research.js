/* The nine turns in Research are a single coil of type. Project the same
 * geometry for motion, keyboard highlights and the reduced-motion view. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var detach;
  var tau = Math.PI * 2;

  // Cache the punctuation once so rotating the coil needs no text layout.
  function makeType() {
    var atlas = document.createElement("canvas");
    atlas.width = 160;
    atlas.height = 32;
    var pen = atlas.getContext("2d");
    pen.font = "26px monospace";
    pen.textBaseline = "middle";
    pen.textAlign = "center";
    pen.fillStyle = "#e2ba82";
    ["·", ":", "+", "·", "·"].forEach(function (character, i) {
      if (i === 3) pen.fillStyle = "#ffdfa4";
      if (i === 4) pen.fillStyle = "#af8153";
      pen.fillText(character, i * 32 + 16, 16);
    });
    return atlas;
  }

  // Wind a narrow ribbon around a tapering axis. The first turn forms the lip.
  function coil(compact) {
    var points = [];
    var turn = 0;
    while (turn < 9) {
      // Ease from the lip into a steady descent, with no corner at the join.
      var t = (turn < 1.12 ? (turn * turn) / 2.24 : turn - 0.56) / 8.44;
      var r = 425 * Math.pow(1 - t, 1.14) + 39;
      var y = 738 * (1 - Math.pow(1 - t, 1.32)) - 300;
      var theta = tau * turn;
      var band = t * 6.5;
      var seed = Math.sin(points.length * 29.74);
      var glyph = seed > 0.88 ? 2 : seed > 0.24 ? 1 : 0;
      var width = (1 - t * 0.63) * 22;
      var fade = Math.min(1, turn * 4, (9 - turn) * 2.8);
      for (var edge = 0; edge < (compact ? 1 : 3); edge++) {
        var radius = r - edge * width * 0.32;
        var angle = theta + edge * 0.006;
        points.push({
          x: radius * Math.cos(angle),
          y: y + edge * width * 0.48,
          z: radius * Math.sin(angle),
          r: radius,
          depth: t,
          sin: Math.sin(angle + band),
          cos: Math.cos(angle + band),
          glyph: edge ? (edge === 1 ? 4 : 0) : glyph,
          size: (compact ? 58 : edge ? 21 : 31) * (1 - t * 0.13),
          opacity: fade * (edge ? (edge === 1 ? 0.44 : 0.23) : 0.88 + 0.1 * seed),
        });
      }
      turn += (compact ? 27 : 12) / (tau * r);
    }
    return points;
  }

  function mount() {
    if (detach) detach();
    detach = null;
    var section = document.querySelector("#research.descent");
    if (!section) return;
    var canvas = section.querySelector(".depth-field");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var atlas;
    var rows = Array.from(section.querySelectorAll(".depth-row"));
    var emphasis = rows.map(function () {
      return 0;
    });
    var levels = rows.map(function (_, i) {
      return (0.94 * i) / Math.max(1, rows.length - 1);
    });
    var frame, observer, compact, points, bounds;
    var hover = -1,
      focus = -1;
    var visible = false,
      dirty = true,
      disposed = false;
    var previous = 0,
      time = 0;
    var tilt = 0,
      roll = 0,
      scroll = 0,
      aimX = 0,
      aimY = 0;

    function paint() {
      var angle = 3.7 - time * 0.237 - scroll * 0.48;
      var pitch = 0.398 + tilt * 0.082 + scroll * 0.065 + Math.sin(time * 0.33) * 0.036;
      var ca = Math.cos(angle),
        sa = Math.sin(angle);
      var cp = Math.cos(pitch),
        sp = Math.sin(pitch);
      var shine = angle - time * 0.52 - scroll * 2;
      var cs = Math.cos(shine),
        ss = Math.sin(shine);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(canvas.width / 1120, canvas.height / 1040);
      ctx.translate(560, 512);
      ctx.rotate(roll * 0.085 + Math.sin(time * 0.235) * 0.032);
      for (var i = 0; i < points.length; i++) {
        var p = points[i];
        var x = p.x * ca - p.z * sa;
        var z = p.z * ca + p.x * sa;
        var y = p.y * cp + z * sp;
        var size = 3000 / (3000 - (z * cp - p.y * sp));
        var front = z / p.r;
        // A narrow glint winds down the lit side of the coil.
        var glint = Math.pow(Math.max(0, cs * p.sin + ss * p.cos), 16);
        var light = 0.42 + 0.22 * front + 0.42 * glint;
        var highlight = 0;
        for (var k = 0; k < emphasis.length; k++) {
          if (emphasis[k] > 0) highlight += emphasis[k] * Math.max(0, 1 - 7 * Math.abs(p.depth - levels[k]));
        }
        var side = p.size * size * (1 + highlight * 0.19);
        ctx.globalAlpha = Math.min(1, p.opacity * (light * (1 - 0.43 * p.depth) + highlight * 0.56));
        var glyph = p.glyph === 0 && light > 0.76 ? 3 : p.glyph;
        ctx.drawImage(atlas, glyph * 32, 0, 32, 32, x * size - side / 2, y * size - side / 2, side, side);
      }
      ctx.restore();
    }

    function measure() {
      bounds = canvas.getBoundingClientRect();
      var small = bounds.width < 205;
      if (!atlas) atlas = makeType();
      if (compact !== small) {
        compact = small;
        canvas.width = compact ? 560 : 1120;
        canvas.height = compact ? 520 : 1040;
        points = coil(compact);
      }
      dirty = false;
    }

    function render(now) {
      frame = null;
      if (!visible || document.hidden || disposed || document.documentElement.classList.contains("has-entry-open")) return;
      var still = reduced.matches;
      var elapsed = previous ? now - previous : 0;
      if (!still && previous && elapsed < 1000 / (compact ? 30 : 60) - 1) {
        request();
        return;
      }
      if (dirty) measure();
      previous = now;
      var dt = Math.min(0.075, elapsed / 1000);
      var ease = still ? 1 : 1 - Math.exp(-6 * dt);
      time = still ? 0 : time + dt;
      var target = (innerHeight / 2 - bounds.top - bounds.height / 2) / (innerHeight + bounds.height);
      scroll += ((still ? 0 : target) - scroll) * ease;
      tilt += ((still ? 0 : aimY) - tilt) * ease;
      roll += ((still ? 0 : aimX) - roll) * ease;
      var selected = hover < 0 ? focus : hover;
      for (var i = 0; i < emphasis.length; i++) {
        emphasis[i] += ((i === selected ? 1 : 0) - emphasis[i]) * ease;
        if (emphasis[i] < 0.001) emphasis[i] = 0;
      }
      paint();
      if (!still) request();
    }

    function request() {
      if (visible && !frame && !disposed && !document.hidden) frame = requestAnimationFrame(render);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = null;
      previous = 0;
      invalidate();
    }
    function invalidate() {
      dirty = true;
      request();
    }
    function scrolled() {
      if (!reduced.matches) invalidate();
    }
    function point(event) {
      if (event.pointerType === "touch" || !visible) return;
      var before = hover;
      hover = event.type === "pointerleave" ? -1 : rows.indexOf(event.target.closest(".depth-row"));
      if (hover < 0 && event.type !== "pointerleave" && bounds && !reduced.matches) {
        aimX = (2 * (event.clientX - bounds.left)) / bounds.width - 1;
        aimY = (2 * (event.clientY - bounds.top)) / bounds.height - 1;
        var influence = Math.max(0, Math.min(1, 3 - 2 * Math.hypot(aimX, aimY)));
        aimX *= influence;
        aimY *= influence;
      } else {
        aimX = aimY = 0;
      }
      if (hover !== before) request();
    }
    function keyboard(event) {
      if (event.type === "focusin") {
        hover = -1;
        aimX = aimY = 0;
      }
      focus = event.type === "focusin" ? rows.indexOf(event.target.closest(".depth-row")) : -1;
      request();
    }
    if (window.IntersectionObserver) {
      observer = new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        if (!visible) {
          hover = -1;
          aimX = aimY = 0;
        }
        sync();
      });
      observer.observe(canvas);
    } else {
      visible = true;
      request();
    }
    var events = [
      [window, "scroll", scrolled],
      [window, "resize", invalidate],
      [reduced, "change", sync],
      [document, "visibilitychange", sync],
      [document, "atelier:entered", sync],
      [section, "pointermove", point],
      [section, "pointerover", point],
      [section, "pointerleave", point],
      [section, "focusin", keyboard],
      [section, "focusout", keyboard],
    ];
    events.forEach(function (event) {
      event[0].addEventListener(event[1], event[2], { passive: true });
    });
    detach = function () {
      disposed = true;
      if (observer) observer.disconnect();
      cancelAnimationFrame(frame);
      events.forEach(function (event) {
        event[0].removeEventListener(event[1], event[2]);
      });
    };
  }
  mount();
  document.addEventListener("atelier:navigated", mount);
})();
