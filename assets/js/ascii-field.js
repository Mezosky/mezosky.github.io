/**
 * The plate and the three planes keep their original depth and scroll fade.
 * A moving pointer twists a small patch of type. Only nearby, non-space
 * characters get individual elements, and every row returns to plain text.
 */
(function () {
  "use strict";

  var POINTER_RANGE = 9;
  var SCROLL_RANGE = 26;
  var TWIST = 1.55; // radians of orbital motion at the centre
  var SPIN = 4.2; // radians of rotation about a glyph's own centre
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var smallOrTouch = window.matchMedia("(hover: none), (max-width: 47.9em)");
  var field, plate, grid, frame, lastFrame;
  var layers = [];
  var listening = false;
  var aim = null;
  var center = null;
  var energy = 0;
  var movedAt = 0;
  var scrollShift = 0;

  // Use the rendered glyph advance and row step, including fractional pixels.
  // The plate's 0.6em approximation isn't exact for every fallback font.
  function measure() {
    var layer = layers[0];
    var el = layer.element;
    var box = el.getBoundingClientRect();
    var rows = layer.rows;
    if (!box.width || rows.length < 2) return null;
    var row = rows[0];
    for (var i = 1; i < rows.length; i++) {
      if (rows[i].text.length > row.text.length) row = rows[i];
    }
    if (!row.text.length) return null;
    var range = document.createRange();
    range.selectNodeContents(row.node);
    var step = range.getBoundingClientRect().width / row.text.length;
    var first = rows[0].node.getBoundingClientRect();
    var dy = rows[1].node.getBoundingClientRect().top - first.top;
    if (step <= 0 || dy <= 0) return null;
    return {
      left: first.left - layer.x,
      top: first.top - layer.y,
      dx: step,
      dy: dy,
      radius: Math.max(74, Math.min(126, dy * 11.4)),
    };
  }

  function release(row) {
    row.node.textContent = row.text;
    row.letters = null;
  }

  // Keep a few spare columns on either side so a small pointer move doesn't
  // recreate a whole line. Preserve whitespace and the original text order.
  function prepare(row, lo, hi) {
    if (row.letters && row.start <= lo && row.end >= hi) return;
    row.start = Math.max(0, lo - 12);
    row.end = Math.min(row.text.length, hi + 12);
    row.letters = [];
    var fragment = document.createDocumentFragment();
    var cursor = 0;
    for (var i = row.start; i < row.end; i++) {
      if (row.text[i] === " ") continue;
      if (i > cursor) fragment.appendChild(document.createTextNode(row.text.slice(cursor, i)));
      var glyph = document.createElement("span");
      glyph.textContent = row.text[i];
      glyph.style.display = "inline-block";
      fragment.appendChild(glyph);
      row.letters.push({ glyph: glyph, column: i, active: false });
      cursor = i + 1;
    }
    if (cursor < row.text.length) fragment.appendChild(document.createTextNode(row.text.slice(cursor)));
    row.node.replaceChildren(fragment);
  }

  function twist(layer) {
    var radius = grid.radius;
    var cx = center.x - grid.left - layer.x;
    var cy = center.y - grid.top - layer.y;
    var depth = 0.8 + 0.2 * layer.lead;
    var first = Math.max(0, Math.floor((cy - radius) / grid.dy));
    var end = Math.min(layer.rows.length, Math.ceil((cy + radius) / grid.dy));
    for (var r = 0; r < layer.rows.length; r++) {
      var row = layer.rows[r];
      if (r < first || r >= end || cx < -radius || cx > row.text.length * grid.dx + radius) {
        if (row.letters) release(row);
        continue;
      }
      var dy = (r + 0.5) * grid.dy - cy;
      var half = Math.sqrt(Math.max(0, radius * radius - dy * dy));
      var lo = Math.max(0, Math.floor((cx - half) / grid.dx));
      var hi = Math.min(row.text.length, Math.ceil((cx + half) / grid.dx));
      if (hi <= lo || (!row.letters && !row.text.slice(lo, hi).trim())) {
        if (row.letters) release(row);
        continue;
      }
      prepare(row, lo, hi);
      for (var i = 0; i < row.letters.length; i++) {
        var letter = row.letters[i];
        var dx = (letter.column + 0.5) * grid.dx - cx;
        var falloff = 1 - (dx * dx + dy * dy) / (radius * radius);
        if (falloff <= 0) {
          if (letter.active) letter.glyph.style.transform = "";
          letter.active = false;
          continue;
        }

        // Rotate positions on concentric arcs, with no shear at the rim.
        // Turn each type character a little farther around its own centre.
        var amount = falloff * falloff * falloff * energy * depth;
        var angle = amount * TWIST;
        var s = Math.sin(angle);
        var c = Math.cos(angle) - 1;
        var x = (c * dx - s * dy).toFixed(2);
        var y = (s * dx + c * dy).toFixed(2);
        var rotation = (amount * SPIN).toFixed(3);
        var scale = (1 + 0.1 * amount).toFixed(3);
        letter.glyph.style.transform = "translate(" + x + "px," + y + "px) rotate(" + rotation + "rad) scale(" + scale + ")";
        letter.active = true;
      }
    }
  }

  function clearType() {
    layers.forEach(function (layer) {
      layer.rows.forEach(function (row) {
        if (row.letters) release(row);
      });
    });
  }

  function translate(x, y) {
    return "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0)";
  }

  function draw(now) {
    frame = null;
    if (!grid) grid = measure();
    if (!grid) return;
    var dt = lastFrame ? Math.min(50, Math.max(1, now - lastFrame)) : 16;
    lastFrame = now;
    var moving = aim && now - movedAt < 100;
    var follow = 1 - Math.exp(-dt / 34);
    if (moving) {
      if (!center) center = { x: aim.x, y: aim.y };
      center.x += (aim.x - center.x) * follow;
      center.y += (aim.y - center.y) * follow;
    }
    var target = moving ? 1 : 0;
    energy += (target - energy) * (1 - Math.exp(-dt / (moving ? 52 : 122)));
    if (energy < 0.008 && !moving) {
      energy = 0;
      if (center) clearType();
      center = null;
      lastFrame = null;
    }
    var px = aim ? (aim.x / window.innerWidth) * 2 - 1 : 0;
    var py = aim ? (aim.y / window.innerHeight) * 2 - 1 : 0;
    layers.forEach(function (layer) {
      layer.x = px * POINTER_RANGE * layer.lead;
      layer.y = (py * POINTER_RANGE + scrollShift * SCROLL_RANGE) * layer.lead;
      layer.element.style.transform = translate(layer.x, layer.y);
      if (energy) twist(layer);
    });
    if (plate) plate.style.transform = translate(0, scrollShift * SCROLL_RANGE * 0.35);
    if (energy) schedule();
  }

  function schedule() {
    if (!frame && listening) frame = window.requestAnimationFrame(draw);
  }

  function onPointerMove(event) {
    if (event.pointerType === "touch" || document.documentElement.classList.contains("has-entry-open")) return;
    if (aim && aim.x === event.clientX && aim.y === event.clientY) return;
    aim = { x: event.clientX, y: event.clientY };
    movedAt = performance.now();
    schedule();
  }

  function leave() {
    aim = null;
    schedule();
  }

  function onScroll() {
    scrollShift = Math.max(0, Math.min(window.scrollY / Math.max(1, window.innerHeight), 1));
    field.style.setProperty("--ascii-scrolled", scrollShift.toFixed(3));
    schedule();
  }

  function resize() {
    grid = null;
    clearType();
    onScroll();
  }

  function setMotion(enabled) {
    if (enabled === listening) return;
    listening = enabled;
    var method = enabled ? "addEventListener" : "removeEventListener";
    window[method]("pointermove", onPointerMove, { passive: true });
    document[method]("pointerleave", leave);
    window[method]("blur", leave);
    window[method]("scroll", onScroll, { passive: true });
    window[method]("resize", resize, { passive: true });
    if (document.fonts && document.fonts[method]) document.fonts[method]("loadingdone", resize);
    if (enabled) {
      resize();
    } else {
      window.cancelAnimationFrame(frame);
      frame = lastFrame = grid = aim = center = null;
      energy = 0;
      clearType();
      layers.forEach(function (layer) {
        layer.x = layer.y = 0;
        layer.element.style.transform = "";
      });
      if (plate) plate.style.transform = "";
      if (field) field.style.removeProperty("--ascii-scrolled");
    }
  }

  function sync() {
    setMotion(layers.length > 0 && !document.hidden && !reducedMotion.matches && !smallOrTouch.matches);
  }

  // A soft navigation replaces the backdrop. Detach from the old one before
  // reading row positions or scheduling any motion for the new page.
  function bind() {
    setMotion(false);
    field = document.querySelector("[data-ascii-field]:not([hidden])");
    plate = field ? field.querySelector("[data-ascii-plate]") : null;
    var elements = field ? field.querySelectorAll("[data-ascii-layer]") : [];
    layers = Array.prototype.map.call(elements, function (el) {
      return {
        element: el,
        lead: (parseFloat(el.getAttribute("data-depth")) || 1) / elements.length,
        x: 0,
        y: 0,
        rows: Array.prototype.map.call(el.children, function (node) {
          return { node: node, text: node.textContent, letters: null };
        }),
      };
    });
    sync();
  }

  function watch(query) {
    if (query.addEventListener) query.addEventListener("change", sync);
    else query.addListener(sync);
  }

  watch(reducedMotion);
  watch(smallOrTouch);
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("atelier:navigated", bind);
  bind();
})();
