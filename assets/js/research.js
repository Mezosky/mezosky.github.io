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

  // One warm point of light, cached for all the travelling highlights.
  function makeSpark() {
    var sprite = document.createElement("canvas");
    sprite.width = sprite.height = 96;
    var pen = sprite.getContext("2d");
    pen.translate(48, 48);
    var glow = pen.createRadialGradient(0, 0, 1, 0, 0, 48);
    glow.addColorStop(0, "#fffbe4");
    glow.addColorStop(0.075, "rgba(255,225,159,0.97)");
    glow.addColorStop(0.22, "rgba(255,181,84,0.35)");
    glow.addColorStop(0.5, "rgba(245,155,64,0.09)");
    glow.addColorStop(1, "rgba(235,142,53,0)");
    pen.fillStyle = glow;
    pen.fillRect(-48, -48, 96, 96);
    pen.fillStyle = "#fff9e6";
    for (var i = 0; i < 4; i++) {
      pen.beginPath();
      pen.moveTo(-3, 0);
      pen.lineTo(0, i % 2 ? 15 : 21);
      pen.lineTo(3, 0);
      pen.fill();
      pen.rotate(tau / 4);
    }
    return sprite;
  }

  // Sample by arc length so the type stays evenly spaced as the radius shrinks.
  function coil(compact) {
    var points = [];
    var turn = 0;
    while (turn < 9) {
      var t = (turn < 1.12 ? (turn * turn) / 2.24 : turn - 0.56) / 8.44;
      var r = 425 * Math.pow(1 - t, 1.14) + 39;
      var theta = tau * turn;
      var seed = Math.sin(points.length * 29.74);
      points.push({
        turn: turn,
        x: r * Math.cos(theta),
        z: r * Math.sin(theta),
        y: 738 * (1 - Math.pow(1 - t, 1.32)) - 300,
        r: r,
        depth: t,
        glyph: seed > 0.88 ? 2 : seed > 0.24 ? 1 : 0,
        size: (compact ? 56 : 31) * (1 - t * 0.13),
        fade: Math.min(1, turn * 4, (9 - turn) * 2.8),
        screenX: 0,
        screenY: 0,
      });
      turn += (compact ? 24 : 12) / (tau * r);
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

    var atlas,
      spark = makeSpark();
    var drag = null,
      spin = 0,
      speed = 0,
      ripple = 2;
    var heads = [0, 0];
    var next = [0, 0];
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

    // Trace the projected coil itself. Interpolate between glyphs so a moving
    // light never jumps to the next sample, even on the small phone canvas.
    function trail(head, index, strength) {
      if (!index || index >= points.length) return;
      var a = points[index - 1],
        b = points[index];
      var f = (head - a.turn) / (b.turn - a.turn);
      var x = a.screenX + (b.screenX - a.screenX) * f;
      var y = a.screenY + (b.screenY - a.screenY) * f;
      var length = compact ? 9 : 18;
      var size = (compact ? 106 : 80) * (1 - 0.38 * a.depth);
      var light = a.fade * strength;
      ctx.strokeStyle = "#ffdc93";
      ctx.lineCap = "round";
      for (var j = 1; j <= length && j <= index; j++) {
        var point = points[index - j];
        var weight = 1 - j / (length + 1);
        ctx.globalAlpha = light * weight * weight;
        ctx.lineWidth = (size / 19) * weight;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(point.screenX, point.screenY);
        ctx.stroke();
        if (j === 1) {
          ctx.globalAlpha = light;
          ctx.drawImage(spark, x - size / 2, y - size / 2, size, size);
        }
        x = point.screenX;
        y = point.screenY;
      }
    }

    function paint() {
      var angle = 3.7 + spin - scroll * 0.85;
      var pitch = 0.39 + tilt * 0.118 + scroll * 0.085 + Math.sin(time * 0.74) * 0.077;
      var ca = Math.cos(angle),
        sa = Math.sin(angle);
      var cp = Math.cos(pitch),
        sp = Math.sin(pitch);
      var phase = time * 1.54;
      // The lights pick up speed as they travel into the tighter turns.
      for (var h = 0; h < heads.length; h++) {
        var u = (time / 16 + 0.13 + h * 0.5) % 1;
        heads[h] = 9 * u * (0.48 + 0.52 * u);
        next[h] = 0;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(canvas.width / 1120, canvas.height / 1040);
      ctx.translate(560, 535);
      ctx.rotate(roll * 0.105 + Math.sin(time * 0.58) * 0.047);
      for (var i = 0; i < points.length; i++) {
        var p = points[i],
          d = p.depth;
        var x = p.x * ca - p.z * sa;
        var z = p.z * ca + p.x * sa;
        var front = z / p.r;
        // A wave travels down the axis. Tapping the coil adds a faster crest.
        var bend = Math.sin(phase - d * 8);
        var pulse = Math.max(0, 1 - 6 * Math.abs(d - ripple));
        var radial = 1 + 0.036 * bend + (0.015 + 0.11 * d) * pulse;
        x = x * radial + (10 + 32 * d) * Math.cos(phase * 0.68 - d * 6);
        z *= radial;
        var height = p.y + 17 * bend + 18 * pulse;
        var y = height * cp + z * sp;
        var size = 3200 / (3200 - (z * cp - height * sp));
        x = p.screenX = x * size * 0.965;
        y = p.screenY = y * size;
        var glint = Math.max(0, Math.sin(phase * 0.86 - d * 12 + p.turn * tau));
        glint *= glint;
        var light = 0.44 + 0.23 * front + 0.39 * glint * glint;
        var highlight = pulse * 0.69;
        for (var k = 0; k < emphasis.length; k++) {
          if (emphasis[k] > 0) highlight += emphasis[k] * Math.max(0, 1 - 7 * Math.abs(d - levels[k]));
        }
        var streak = 0;
        for (h = 0; h < heads.length; h++) {
          if (p.turn < heads[h]) {
            next[h] = i + 1;
            streak = Math.max(streak, 1 - (heads[h] - p.turn) * 3.8);
          }
        }
        var side = p.size * size * (1 + highlight * 0.24 + streak * 0.36);
        var alpha = p.fade * (light * (1 - 0.35 * d) + highlight * 0.66 + streak * streak * 0.8);
        ctx.globalAlpha = Math.min(1, alpha);
        var glyph = p.glyph === 0 && alpha > 0.69 ? 3 : p.glyph;
        ctx.drawImage(atlas, glyph * 32, 0, 32, 32, x - side / 2, y - side / 2, side, side);
        if (!compact) {
          var s = side * 0.71;
          var spread = (10 + 17 * glint + 12 * highlight) * (1 - d * 0.58);
          ctx.globalAlpha = Math.min(0.65, alpha * 0.52);
          ctx.drawImage(atlas, 128, 0, 32, 32, x * (1 - spread / 680) - s / 2, y + spread * 0.6 - s / 2, s, s);
        }
      }
      for (h = 0; h < heads.length; h++) trail(heads[h], next[h], h ? 0.8 : 1);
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
      if (still) {
        spin = speed = 0;
        ripple = 2;
      } else {
        if (!drag) {
          spin += (speed - 0.46) * dt;
          speed *= Math.exp(-2.15 * dt);
        }
        ripple = Math.min(2, ripple + dt * 0.94);
      }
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
      release();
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
      if (event.pointerType === "touch" || !visible || drag) return;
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
    // Hold the front of the coil under the pointer. On release, let angular
    // velocity decay back to the idle drift. Vertical touch gestures stay native.
    function grab(event) {
      if (reduced.matches || !visible || !event.isPrimary || event.button !== 0 || drag) return;
      drag = { id: event.pointerId, x: event.clientX, start: event.clientX, stamp: event.timeStamp, travel: 0 };
      canvas.setPointerCapture(event.pointerId);
      speed = 0;
      hover = -1;
      aimX = aimY = 0;
    }
    function move(event) {
      if (!drag || event.pointerId !== drag.id) return;
      var shift = ((drag.x - event.clientX) * 4.4) / canvas.clientWidth;
      var elapsed = Math.max(8, event.timeStamp - drag.stamp);
      speed = Math.max(-7, Math.min(7, 0.45 * speed + (0.55 * shift * 1000) / elapsed));
      spin += shift;
      drag.travel = Math.max(drag.travel, Math.abs(event.clientX - drag.start));
      drag.x = event.clientX;
      drag.stamp = event.timeStamp;
    }
    function release(event) {
      if (!drag || (event && event.pointerId !== drag.id)) return;
      var last = drag;
      drag = null;
      if (canvas.hasPointerCapture(last.id)) canvas.releasePointerCapture(last.id);
      if (!event || event.type !== "pointerup") speed = 0;
      else {
        if (last.travel < 5) speed = -4.1;
        else if (event.timeStamp - last.stamp > 95) speed = 0;
        ripple = -0.14;
      }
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
    canvas.classList.add("is-turnable");
    var events = [
      [canvas, "pointerdown", grab],
      [canvas, "pointermove", move],
      [canvas, "pointerup", release],
      [canvas, "pointercancel", release],
      [canvas, "lostpointercapture", release],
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
      canvas.classList.remove("is-turnable");
      if (observer) observer.disconnect();
      release();
      cancelAnimationFrame(frame);
      events.forEach(function (event) {
        event[0].removeEventListener(event[1], event[2]);
      });
    };
  }
  mount();
  document.addEventListener("atelier:navigated", mount);
})();
