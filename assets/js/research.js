/* Four moving illustrations for the research questions. These are engravings,
 * not model outputs. The tabs and paper links don't depend on canvas support. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var detach,
    tau = Math.PI * 2;
  var sin = Math.sin,
    cos = Math.cos;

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

  // Engrave in a common 1000 x 800 coordinate system. Keep the grain and stars
  // fixed on the paper as the geometry moves over them.
  function prints(ctx) {
    var spark = makeSpark(),
      seed = 914;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    var sky = document.createElement("canvas");
    sky.width = 1000;
    sky.height = 800;
    var pen = sky.getContext("2d");
    for (var n = 0; n < 1100; n++) {
      var x = random() * 1000,
        y = random() * 800,
        r = Math.hypot((x - 500) / 500, (y - 400) / 400);
      if (r > 1) continue;
      var size = 0.8 + random() * 2.1;
      pen.fillStyle = "#ffe5bd";
      pen.globalAlpha = (1 - r * r) * random() * 0.65;
      pen.fillRect(x, y, size, size);
    }
    var dust = [];
    for (var d = 0; d < 1250; d++) dust.push([random(), random(), random(), random()]);
    function line(ink, width, alpha) {
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    function bead(x, y, r, ink, alpha) {
      ctx.fillStyle = ink;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, tau);
      ctx.fill();
    }
    function star(x, y, s, opacity) {
      ctx.globalAlpha = opacity;
      ctx.drawImage(spark, x - s / 2, y - s / 2, s, s);
    }
    // A continuous ribbon. Outer and inner edges follow the same helix so
    // the transverse marks and the travelling lights stay attached in 3D.
    function descent(t, spin, tilt) {
      var pitch = 0.29 + 0.035 * sin(0.54 * t) + tilt * 0.045;
      ctx.translate(500, 405);
      ctx.rotate(-0.13 + 0.035 * sin(0.4 * t));
      var a = [],
        b = [],
        steps = 960;
      for (var i = 0; i <= steps; i++) {
        var u = i / steps,
          v = 1 - u,
          turn = 7.5 * u;
        var p = turn * tau + spin + 0.25,
          z = sin(p),
          radius = 389 * Math.pow(v, 1.25) + 30;
        var y = 340 - 562 * Math.pow(v, 1.19);
        var w = (30 + 49 * v) * (0.89 + 0.1 * cos(p + 1.5) + 0.085 * sin(2 * p + t * 0.4));
        a[i] = { x: radius * cos(p), y: y + pitch * radius * z, light: z };
        b[i] = { x: (radius - w) * cos(p), y: y + pitch * (radius - w) * z + 33 * v + 9 };
      }
      for (var h = 0; h <= 16; h++) {
        var f = h / 16,
          edge = h === 0 || h === 16;
        var ink = h < 6 ? "#ffe2a5" : h < 12 ? "#e4b777" : "#bf804f";
        ctx.beginPath();
        for (var k = 0; k <= steps; k++) {
          var o = a[k],
            inner = b[k];
          var px = o.x + (inner.x - o.x) * f,
            py = o.y + (inner.y - o.y) * f;
          ctx.lineTo(px, py);
          if (k % 16 === 0 && k > 0) {
            var front = 0.54 + 0.46 * a[k - 8].light;
            var light = (0.23 + front * 0.72) * Math.min(1, k / 64, (steps - k + 10) / 52);
            line(ink, edge ? 2.25 : 1.05, light * (edge ? 1 : 0.48 + 0.26 * sin(h * 3.5)));
            ctx.beginPath();
            ctx.moveTo(px, py);
          }
        }
      }
      for (var j = 0; j < steps; j += 2) {
        var level = a[j],
          fade = Math.min(1, (steps - j) / 75, (j + 2) / 48);
        if (j % 8 === 0 || j < 320) {
          ctx.beginPath();
          ctx.moveTo(level.x, level.y);
          ctx.lineTo(b[j].x, b[j].y);
          line("#dcb883", j % 8 === 0 ? 1.6 : 0.8, (0.24 + 0.14 * level.light) * fade);
        }
        if (j % 4 === 0) bead(level.x, level.y, 1.6 + level.light, "#ffedbf", (0.67 + level.light * 0.3) * fade);
      }
      for (var s = 0; s < 2; s++) {
        var head = (t * 0.07 + 0.069 + s * 0.46) % 1;
        for (var m = 16; m >= 0; m--) {
          var p0 = (head * steps - m + steps) % steps,
            idx = Math.floor(p0),
            q = p0 - idx;
          var aa = a[idx],
            ab = a[idx + 1];
          var xx = aa.x + (ab.x - aa.x) * q,
            yy = aa.y + (ab.y - aa.y) * q;
          var power = Math.min(1, (steps - p0) / 21, p0 / 19);
          if (m) bead(xx, yy, 4.8 - m * 0.23, "#fff2bd", (power * (17 - m)) / 19);
          else star(xx, yy, 117 - 48 * head + 7 * sin(3 * t), power);
        }
      }
    }

    // A blue population in orbit. The bright point leaves its orbit along
    // the tangent and continues beyond the population.
    function outlier(t, spin, tilt) {
      ctx.translate(437, 438);
      ctx.rotate(-0.43 + 0.075 * sin(spin));
      var pitch = 0.62 + 0.07 * tilt;
      for (var i = 0; i < 26; i++) {
        var radius = 80 + 10 * i;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * pitch, 0.035 * sin(spin + 0.4 * i), 0, tau);
        line("#9cceeb", i % 5 ? 1.15 : 2.25, i % 5 ? 0.23 : 0.48);
      }
      for (var j = 0; j < dust.length; j++) {
        var grain = dust[j],
          r = 60 + 143 * (grain[0] + grain[1]);
        var a = grain[2] * tau + spin * (0.23 + grain[0] * 0.64);
        var x = cos(a) * r,
          y = sin(a) * r * pitch + 13 * sin(a * 4 + spin + grain[3] * 4);
        bead(x, y, 0.85 + 3.1 * Math.pow(grain[3], 3), j % 8 ? "#9ecdec" : "#edf8ff", 0.36 + 0.62 * grain[1]);
      }
      for (var k = 0; k < 8; k++) {
        var theta = k * 2.4 + spin * 0.52,
          rr = 130 + 24 * k;
        star(cos(theta) * rr, sin(theta) * rr * pitch, 32 + 12 * sin(t + k), 0.88);
      }
      var end = 454 + 32 * sin(spin * 1.26),
        rise = -105 + 31 * cos(spin * 1.3);
      for (var h = 0; h < 12; h++) {
        ctx.beginPath();
        ctx.moveTo(-185, -8);
        ctx.bezierCurveTo(-155, 178 + h, 102, 126 + h * 4, 204, 56 + h * 2);
        ctx.quadraticCurveTo(294, -16 + h * 2, end, rise);
        line(h ? "#eba865" : "#ffe3b2", h ? 1.1 : 3, h ? 0.14 : 0.93);
      }
      for (var m = 0; m < 130; m++) {
        var u = (dust[m][0] + t * 0.24) % 1,
          v = 1 - u;
        var xx = v * v * 204 + 2 * u * v * 294 + u * u * end,
          yy = v * v * 56 - 32 * u * v + u * u * rise;
        bead(xx, yy + (dust[m][2] - 0.5) * v * 55, 1 + dust[m][1] * 2, "#ffe5ad", 0.3 + 0.6 * u);
      }
      bead(end, rise, 8, "#fff1c8", 1);
      star(end, rise, 165 + 18 * sin(t * 2), 1);
      ctx.beginPath();
      ctx.arc(end, rise, 34 + 12 * sin(t * 1.7), 0, tau);
      line("#ffcf8d", 1.35, 0.52);
    }

    // The masks are separate impressions of a drawn profile. Staggering
    // their placement exposes the outlines that would otherwise coincide.
    function profile(t, spin, tilt) {
      ctx.translate(500, 411);
      ctx.scale(0.94, 0.94);
      ctx.rotate(-0.04 + 0.05 * tilt);
      var gap = 11 + 4 * cos(spin * 1.5);
      var layers = 23;
      for (var i = 0; i <= layers; i++) {
        var f = i / layers;
        ctx.save();
        ctx.translate((i - 11) * gap, 41 * sin(f * 3.1 + spin) - 18);
        ctx.rotate((0.5 - f) * 0.12);
        ctx.beginPath();
        ctx.moveTo(-253, 292);
        ctx.bezierCurveTo(-89, 214, -121, 133, -182, 49);
        ctx.bezierCurveTo(-302, -113, -187, -321, -6, -310);
        ctx.bezierCurveTo(121, -308, 185, -232, 191, -151);
        ctx.bezierCurveTo(193, -116, 214, -91, 207, -74);
        ctx.bezierCurveTo(189, -54, 238, -14, 254, 14);
        ctx.bezierCurveTo(264, 33, 224, 31, 217, 44);
        ctx.bezierCurveTo(210, 53, 232, 65, 226, 74);
        ctx.quadraticCurveTo(223, 81, 202, 84);
        ctx.quadraticCurveTo(230, 92, 219, 105);
        ctx.bezierCurveTo(198, 121, 222, 158, 198, 175);
        ctx.bezierCurveTo(179, 194, 115, 173, 93, 188);
        ctx.bezierCurveTo(64, 211, 72, 263, 104, 305);
        ctx.quadraticCurveTo(-48, 264, -253, 292);
        ctx.fillStyle = "#0d1615";
        ctx.globalAlpha = 0.37;
        ctx.fill();
        line(i === layers ? "#ffdf9c" : "#9fd7bc", i % 5 === 3 ? 2.9 : 1.5, 0.54 + 0.44 * f);
        if (i === layers) {
          ctx.clip();
          for (var j = -63; j < 75; j++) {
            ctx.beginPath();
            ctx.moveTo(-256, j * 6 + 51);
            ctx.bezierCurveTo(-12, j * 8 - 162, 28, j * 6 + 86, 263, j * 5 - 23);
            line("#a3c7aa", 1.25, 0.39 + 0.17 * sin(j * 0.27));
          }
          for (var k = 0; k < 650; k++) {
            var p = dust[k];
            bead(498 * p[1] - 234, p[2] * 610 - 304, p[0] * 1.7, "#efd9aa", 0.65);
          }
          ctx.beginPath();
          ctx.moveTo(105, -56);
          ctx.quadraticCurveTo(143, -96, 194, -82);
          ctx.moveTo(126, -33);
          ctx.quadraticCurveTo(151, -52, 188, -47);
          ctx.quadraticCurveTo(167, -22, 126, -33);
          ctx.moveTo(138, -21);
          ctx.quadraticCurveTo(170, -12, 186, -36);
          ctx.moveTo(210, 27);
          ctx.quadraticCurveTo(184, 16, 191, 33);
          ctx.moveTo(156, 85);
          ctx.quadraticCurveTo(175, 78, 207, 85);
          line("#ffe6b6", 2.45, 0.77);
          star(168, -40, 84 + 17 * sin(t * 2), 1);
        }
        ctx.restore();
      }
    }

    // Bundles share a single path before parting at the same point.
    function split(t, spin, tilt) {
      ctx.translate(500, 422);
      ctx.rotate(-0.14 + tilt * 0.045);
      function branch(x, h, side) {
        var s = (x + 417) / 834;
        var time = spin * 0.98 + h * 0.028;
        var neck = Math.max(0, (s - 0.37) / 0.63);
        var spread = neck * neck * (3 - 2 * neck);
        var wave = sin(tau * s + time) * 41 + 24 * sin(11 * s + h * 0.045 + spin);
        var taper = Math.pow(Math.max(0, sin(Math.PI * s)), 0.62);
        return (
          taper * ((h - 22) * 3.4 * cos(8 * s + spin) + wave * 0.72) +
          wave * 0.28 +
          side * spread * (180 + 22 * cos(s * 9 + spin)) +
          (1 - s) * 80 -
          40
        );
      }
      for (var side = -1; side <= 1; side += 2) {
        for (var i = 0; i < 45; i++) {
          ctx.beginPath();
          for (var x = -417; x <= 417; x += 6) ctx.lineTo(x, branch(x, i, side));
          line(side === 1 ? "#eb8154" : "#f8cf93", i % 11 ? 1.32 : 2.35, i % 11 ? 0.54 : 0.87);
        }
        var front = ((t * 0.148 + 0.8) % 1) * 834 - 417;
        if (side < 0 || front > -108) {
          var y = branch(front, 22, side);
          star(front, y, 102, Math.min(1, (417 - Math.abs(front)) / 48));
        }
        star(417, branch(417, 22, side), 96, 0.96);
        for (var d = 0; d < 280; d++) {
          var p = dust[d],
            tx = (p[0] + t * 0.07) % 1,
            sx = tx * 834 - 417;
          bead(sx, branch(sx, p[1] * 44, side) + 80 * (p[2] - 0.5), 1 + 1.2 * p[1], "#ffe0ac", p[2] * 0.86);
        }
      }
    }
    var painters = [descent, outlier, profile, split];
    return function (index, t, spin, tilt) {
      ctx.globalAlpha = 1;
      ctx.drawImage(sky, 0, 0);
      ctx.save();
      painters[index](t, spin, tilt);
      ctx.restore();
    };
  }

  function mount() {
    if (detach) detach();
    detach = null;
    var atlas = document.querySelector("#research .depth-atlas");
    if (!atlas) return;
    var choices = atlas.querySelector(".depth-choices");
    var tabs = Array.from(choices.querySelectorAll("button"));
    var studies = Array.from(atlas.querySelectorAll(".depth-study"));
    var canvas = atlas.querySelector("canvas"),
      ctx = canvas.getContext("2d");
    var paint = ctx && prints(ctx);
    var active = 0,
      visible = false,
      frame = 0,
      previous = 0,
      time = 0,
      dirty = true;
    var drag,
      spin = 0.15,
      speed = 0,
      aim = 0,
      tilt = 0,
      observer,
      resize;
    var fading,
      changed = 0;
    function request() {
      if (ctx && !frame && visible && !document.hidden) frame = requestAnimationFrame(render);
    }
    function select(index) {
      if (index !== active && ctx && !reduced.matches && visible) {
        fading = document.createElement("canvas");
        fading.width = canvas.width;
        fading.height = canvas.height;
        fading.getContext("2d").drawImage(canvas, 0, 0);
        changed = performance.now();
      }
      active = index;
      tabs.forEach(function (tab, i) {
        var selected = i === active;
        tab.tabIndex = selected ? 0 : -1;
        tab.setAttribute("aria-selected", String(selected));
        var study = studies[i];
        study.setAttribute("role", "tabpanel");
        study.setAttribute("aria-labelledby", tab.id);
        study.setAttribute("aria-hidden", String(!selected));
        study.tabIndex = selected && !study.querySelector("a") ? 0 : -1;
      });
      atlas.setAttribute("data-print", tabs[index].getAttribute("data-topic"));
      request();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () {
        select(i);
      });
      tab.addEventListener("keydown", function (e) {
        var index;
        if (e.key === "ArrowLeft") index = (i + tabs.length - 1) % tabs.length;
        else if (e.key === "ArrowRight") index = (i + 1) % tabs.length;
        else if (e.key === "Home") index = 0;
        else if (e.key === "End") index = tabs.length - 1;
        else return;
        e.preventDefault();
        select(index);
        tabs[index].focus({ preventScroll: true });
      });
    });
    choices.hidden = false;
    select(0);
    if (!ctx) {
      canvas.hidden = true;
      return;
    }
    function render(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      var still = reduced.matches,
        delta = now - previous;
      if (!still && delta < 30 && !drag && !fading) {
        request();
        return;
      }
      previous = now;
      if (dirty) {
        var unit = Math.max(0.1, Math.min(1.6, (canvas.clientWidth * Math.max(1.8, window.devicePixelRatio || 1)) / 1000));
        var base = Math.round(200 * unit);
        canvas.width = 5 * base;
        canvas.height = 4 * base;
        ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / 800, 0, 0);
        dirty = false;
      }
      var dt = Math.min(0.065, delta / 1000);
      if (still) {
        time = tilt = speed = 0;
        spin = 0.15;
        fading = null;
      } else {
        time += dt;
        tilt += (aim - tilt) * (1 - Math.exp(-6 * dt));
        if (!drag) {
          spin += (speed - 0.39) * dt;
          speed *= Math.exp(-2.15 * dt);
        }
      }
      ctx.clearRect(0, 0, 1000, 800);
      paint(active, time, spin, tilt);
      if (fading) {
        var mix = Math.max(0, 1 - (now - changed) / 420);
        if (mix > 0) {
          ctx.globalAlpha = mix;
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillRect(0, 0, 1000, 800);
          ctx.globalCompositeOperation = "source-over";
          ctx.drawImage(fading, 0, 0, 1000, 800);
          ctx.globalAlpha = 1;
        } else fading = null;
      }
      if (!still) request();
    }
    function grab(event) {
      if (reduced.matches || !event.isPrimary || event.button !== 0 || drag) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, stamp: event.timeStamp, travel: 0, width: canvas.clientWidth };
      canvas.setPointerCapture(event.pointerId);
      speed = aim = 0;
    }
    function move(event) {
      if (reduced.matches) return;
      if (!drag) {
        if (event.pointerType !== "touch") aim = (2 * event.offsetY) / canvas.clientHeight - 1;
        return;
      }
      if (event.pointerId !== drag.id) return;
      var shift = ((drag.x - event.clientX) * 5) / drag.width;
      var elapsed = Math.max(8, event.timeStamp - drag.stamp);
      speed = Math.max(-7, Math.min(7, 0.45 * speed + (0.55 * shift * 1000) / elapsed));
      spin += shift;
      drag.travel += Math.abs(event.clientX - drag.x);
      drag.x = event.clientX;
      drag.stamp = event.timeStamp;
    }
    function release(event) {
      if (!drag || (event && event.pointerId !== drag.id)) return;
      var last = drag;
      drag = null;
      if (canvas.hasPointerCapture(last.id)) canvas.releasePointerCapture(last.id);
      if (!event || event.type !== "pointerup") speed = 0;
      else if (last.travel < 5 && Math.abs(last.y - event.clientY) < 5) speed = -4;
      else if (event.timeStamp - last.stamp > 95) speed = 0;
    }
    function sync() {
      release();
      cancelAnimationFrame(frame);
      frame = previous = 0;
      dirty = true;
      request();
    }
    if (window.ResizeObserver) {
      resize = new ResizeObserver(function () {
        dirty = true;
        request();
      });
      resize.observe(canvas);
    }
    if (window.IntersectionObserver) {
      observer = new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        sync();
      });
      observer.observe(canvas);
    } else {
      visible = true;
      request();
    }
    var events = [
      [canvas, "pointerdown", grab],
      [canvas, "pointermove", move],
      [canvas, "pointerup", release],
      [canvas, "pointercancel", release],
      [canvas, "lostpointercapture", release],
      [
        canvas,
        "pointerleave",
        function () {
          aim = 0;
        },
      ],
      [window, "resize", sync],
      [reduced, "change", sync],
      [document, "visibilitychange", sync],
      [document, "atelier:entered", sync],
    ];
    events.forEach(function (e) {
      e[0].addEventListener(e[1], e[2], { passive: true });
    });
    detach = function () {
      visible = false;
      if (observer) observer.disconnect();
      if (resize) resize.disconnect();
      sync();
      events.forEach(function (e) {
        e[0].removeEventListener(e[1], e[2]);
      });
    };
  }
  mount();
  document.addEventListener("atelier:navigated", mount);
})();
