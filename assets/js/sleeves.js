/* One transparent plate for the centre record. The paths use the original
 * artwork's 960-unit coordinates so the ink stays registered at any size. */
(function () {
  "use strict";
  var sin = Math.sin,
    cos = Math.cos,
    tau = Math.PI * 2;

  function dot(ctx, x, y, r, ink) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = ink;
    ctx.fill();
  }
  function line(ctx, ink, width) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // Tilt the polar axis, project moving bands onto the sphere and occlude
  // them with the near half of the rings. Lighting stays fixed in space.
  function planet(ctx) {
    var marks = [];
    var seed = 435;
    function rand() {
      return (seed = (seed * 16807) % 2147483647) / 2147483647;
    }
    for (var i = 0; i < 270; i++) {
      var lat = (rand() - 0.5) * 2.75;
      marks.push({
        y: 244 * sin(lat),
        r: 244 * cos(lat),
        angle: rand() * tau,
        length: 0.028 + rand() * 0.29,
        width: 1 + rand() * 3,
        light: rand() > 0.4,
      });
    }
    return function (t) {
      ctx.save();
      ctx.translate(497, 572);
      ctx.rotate(-0.355);
      ctx.beginPath();
      ctx.arc(0, 0, 246, 0, tau);
      ctx.clip();
      ctx.beginPath();
      ctx.rect(-248, -248, 496, 496);
      ctx.moveTo(302, 0);
      ctx.ellipse(0, 0, 302, 67, 0, 0, Math.PI);
      ctx.lineTo(-605, 0);
      ctx.ellipse(0, 0, 605, 136, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.clip("evenodd");
      for (var k = 0; k < marks.length; k++) {
        var m = marks[k];
        var a = (m.angle + t * 0.284) % tau;
        if (a > Math.PI) continue;
        var strength = sin(a);
        ctx.globalAlpha = strength * (0.54 + 0.21 * cos(a)) * (m.y > 110 ? 0.38 : 1);
        ctx.beginPath();
        for (var j = 0; j <= 4; j++) {
          var angle = Math.min(Math.PI, a + (j * m.length) / 4);
          var x = -m.r * cos(angle),
            y = 0.987 * m.y + 0.158 * m.r * sin(angle);
          ctx.lineTo(x, y);
        }
        line(ctx, m.light ? "#ffe1a1" : "#421e11", m.width);
      }
      // A small oval in a high latitude band foreshortens near the limb.
      for (var u = 0; u < 3; u++) {
        var theta = (t * 0.284 + 0.87 + (u * tau) / 3) % tau;
        if (theta > Math.PI) continue;
        var latitude = [-88, 8, -144][u],
          span = Math.sqrt(244 * 244 - latitude * latitude);
        ctx.save();
        ctx.translate(-span * cos(theta), latitude * 0.987 + span * 0.158 * sin(theta));
        ctx.rotate((0.158 * cos(theta)) / Math.max(0.3, sin(theta)));
        ctx.scale(Math.max(0.01, sin(theta)), 1);
        ctx.globalAlpha = 0.72 * sin(theta);
        for (var ring = 0; ring < 4; ring++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, 33 - 7 * ring, 10 - 2 * ring, 0, 0, tau);
          line(ctx, ring % 2 ? "#66270f" : "#fff0bc", 2.1);
        }
        ctx.restore();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(497, 572);
      ctx.rotate(-0.355);
      // Small glints trace the visible ring arcs.
      for (var n = 0; n < 3; n++) {
        var phase = (t * 0.25 + 1.1 + n * 2.14) % tau;
        if (phase >= Math.PI) continue;
        var r = [340, 463, 546][n];
        ctx.globalAlpha = sin(phase);
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.224, 0, phase - 0.12, phase);
        line(ctx, "#fff0b7", 3);
        dot(ctx, r * cos(phase), r * 0.224 * sin(phase), 4.7, "#fff7d4");
      }
      ctx.restore();
    };
  }

  // The sea is a stack of etched profiles. Each frequency travels at its
  // own speed. Keep the irregularities tied to the paper to avoid flicker.
  function waves(ctx, viewport) {
    var cols = 220,
      rows = 63;
    var ripples = [];
    for (var k = 0; k <= cols; k++) {
      var x = k / cols;
      ripples.push([cos(x * 12), sin(x * 12), sin(x * 14), cos(x * 14), sin(x * 6), cos(x * 6), sin(x * 34), cos(x * 34), sin(x * 97), cos(x * 97)]);
    }
    var rough = new Float32Array(rows * (cols + 1));
    for (var j = 0; j < rough.length; j++) rough[j] = 2 * sin(157.49 * j) * cos(19.43 * j);
    var heights = new Float32Array(cols + 1);
    return function (t) {
      ctx.fillStyle = "#131d30";
      ctx.fillRect(0, 399, 960, 561);
      // The card has a flexible horizon. Keep the moon circular even
      // when its canvas fills a tall phone or a wide landscape layout.
      var ratio = viewport ? (viewport.clientHeight * 960) / (viewport.clientWidth * 448) : 1;
      ctx.save();
      ctx.translate(474, 491);
      if (ratio > 0) ctx.scale(Math.min(1, ratio), Math.min(1, 1 / ratio));
      dot(ctx, 0, 0, 152, "#f2dbc4");
      ctx.restore();
      for (var i = 0; i < rows; i++) {
        var h = i / 62;
        var a = 4 * h + 0.43 * t,
          b = 6 * h + 0.29 * t,
          c = -h * 7 + 0.32 * t,
          d = h * 12 - 0.7 * t,
          e = h * 47 - 0.77 * t;
        var coeff = [25 * cos(a), 25 * sin(a), 18 * cos(b), 18 * sin(b), 10 * cos(c), 10 * sin(c), 7 * cos(d), 7 * sin(d), 4 * cos(e), 4 * sin(e)];
        ctx.beginPath();
        for (var q = 0; q <= cols; q++) {
          var p = ripples[q],
            y = 459 + 554 * h + rough[i * (cols + 1) + q];
          for (var f = 0; f < 10; f++) y += coeff[f] * p[f];
          heights[q] = y;
          ctx.lineTo((q * 960) / cols, y);
        }
        line(ctx, i % 4 ? "#98acc0" : "#cedae1", 2.7);
        ctx.lineTo(961, 975);
        ctx.lineTo(-1, 975);
        ctx.fillStyle = "#131d30";
        ctx.fill();
        var mid = Math.round(cols * (0.49 + 0.048 * sin(i * 0.8 + 0.76 * t)));
        var w = Math.round(cols * (0.035 + 0.122 * (0.5 + 0.5 * sin(9 * i + 1.15 * t)) * (1 - h)));
        ctx.beginPath();
        for (var m = mid - w; m <= mid + w; m++) ctx.lineTo((m * 960) / cols, heights[m]);
        line(ctx, "#ffdaa0", 2.7 + 1.05 * sin(i * 2.6 + t));
      }
    };
  }

  // Trace the same parametric curves as the two trajectory prints.
  function trace(ctx, green) {
    function point(u) {
      return green ? [278 + 420 * u, 564 + 164 * sin(-0.3 + u * 7)] : [130 + 740 * u, 760 - 390 * u - 73 * sin(u * tau * 1.15)];
    }
    return function (t) {
      var u = (t / (green ? 6 : 8) + 0.045) % 1;
      var head = point(u);
      var fade = Math.min(1, u * 9, (1 - u) * 9);
      var ink = green ? "#ffda91" : "#fff4cb";
      for (var i = 0; i < 32; i++) {
        var start = u - 0.21 + (i * 0.21) / 32;
        if (start < 0) continue;
        ctx.globalAlpha = (fade * i) / 32;
        var p = point(start),
          q = point(start + 0.21 / 32);
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
        line(ctx, ink, 4.6);
      }
      ctx.globalAlpha = fade;
      dot(ctx, head[0], head[1], 8.5, ink);
      var stops = green ? [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1] : [0.08, 0.46, 0.95];
      stops.forEach(function (stop) {
        var age = ((u - stop + 1) % 1) * 5;
        if (age > 1) return;
        var pos = point(stop);
        ctx.globalAlpha = 0.94 * (1 - age);
        ctx.beginPath();
        ctx.arc(pos[0], pos[1], (green ? 11 : 25) + 34 * age, 0, tau);
        line(ctx, ink, 3);
      });
      // A strand catches the light as the point crosses the drawing.
      for (var n = 0; n < 3; n++) {
        var w = (t * 0.112 + n / 3) % 1;
        ctx.globalAlpha = 0.72 * sin(w * Math.PI);
        var angle = 0.44 * Math.PI + w * 1.05 - 0.05;
        ctx.beginPath();
        for (var j = 0; j <= 290; j++) {
          var z = (j * tau) / 290;
          if (green) {
            ctx.lineTo(
              493 + (330 + 149 * sin(z * 3 + 3 * w) + 85 * cos(z * 2 + 2 * w)) * cos(z + 0.63 * w),
              680 + (304 + 60 * cos(z * 2 + w * tau)) * sin(z)
            );
          } else {
            var x = (276 + 82 * w) * sin(z) + 36 * sin(z * 4),
              y = 155 * sin(z * 2 + w * 1.38) + 47 * sin(z * 3 + 1.2);
            ctx.lineTo(487 + x * cos(angle) - y * sin(angle), 669 + x * sin(angle) + y * cos(angle));
          }
        }
        line(ctx, ink, 2.8);
      }
    };
  }

  // The sun passes behind the ridge. Clip to its original skyline.
  function sunset(ctx) {
    var sky = new Path2D();
    sky.moveTo(490, 176);
    for (var i = 490; i <= 918; i++) {
      var x = i / 960;
      sky.lineTo(i, 542 - 157 * Math.exp(-Math.pow(x - 0.866, 2) / 0.005) * 0.28 + 7 * sin(x * 17));
    }
    sky.lineTo(918, 176);
    sky.closePath();
    return function (t) {
      ctx.clip(sky);
      dot(ctx, 701, 356, 168, "#e3cb9d");
      var rise = 0.5 - 0.5 * cos(0.39 * t);
      dot(ctx, 701 - 20 * rise, 356 + 93 * rise, 165, "#bd4830");
    };
  }

  // Project a continuous loop of film at the angle of the original strip.
  function film(ctx) {
    return function (t) {
      ctx.translate(480, 638);
      ctx.rotate(-0.234);
      var travel = t * 0.19;
      ctx.fillStyle = "#201916";
      ctx.fillRect(-640, -242, 1280, 484);
      for (var i = -3; i <= 3; i++) {
        var frame = i + Math.floor(travel);
        var x = (frame - travel) * 260;
        var phase = sin((frame * tau) / 16) / sin(tau / 16);
        ctx.fillStyle = "#c16a3e";
        for (var n = -2; n <= 2; n++) {
          ctx.fillRect(x + n * 53 - 15, -220, 30, 28);
          ctx.fillRect(x + n * 53 - 15, 192, 30, 28);
        }
        ctx.fillStyle = "#d49258";
        ctx.fillRect(x - 122, -164, 242, 328);
        for (var j = 0; j < 14; j++) {
          ctx.beginPath();
          ctx.arc(x + 23 * phase + 2 * j, phase * 36 - 61 + 3 * j, 110 - 6.95 * j, 0, tau);
          line(ctx, "#35211a", 3.5);
        }
        dot(ctx, x + 23 * phase + 27, 36 * phase - 20, 27, "#13131a");
        ctx.fillStyle = "#2b1910";
        for (var k = 0; k < 8; k++) ctx.fillRect(x + 19 * k - 82, 132, 1.7, k % 3 ? 11 : 18);
      }
    };
  }

  var scenes = {
    voyager: planet,
    deep: waves,
    truth: trace,
    paths: function (ctx) {
      return trace(ctx, true);
    },
    level: sunset,
    temporal: film,
  };
  window.atelierSleeves = function (stage, reduced) {
    var plate = document.createElement("canvas");
    var ctx = plate.getContext("2d");
    if (!ctx) return null;
    plate.width = plate.height = 704;
    plate.className = "sleeve-ink";
    plate.setAttribute("aria-hidden", "true");
    var echo = document.createElement("canvas");
    echo.width = 704;
    echo.height = 120;
    echo.className = "sleeve-echo";
    echo.setAttribute("aria-hidden", "true");
    var mirror = echo.getContext("2d");
    var image, scene, frame, observer, retire, reflection;
    var visible = !window.IntersectionObserver;
    var last = 0,
      time = 0;
    function paint(now) {
      frame = 0;
      if (!image || !stage.isConnected) return;
      if (!last || now - last >= 32) {
        if (last) time += Math.min(80, now - last) / 1000;
        last = now;
        ctx.clearRect(0, 0, 704, 704);
        ctx.save();
        ctx.scale(704 / 960, 704 / 960);
        scene(time);
        ctx.restore();
        var fade = Math.min(1, time * 2.3);
        plate.style.opacity = fade;
        if (reflection) {
          mirror.clearRect(0, 0, 704, 120);
          mirror.drawImage(image, 0, 584, 704, 120, 0, 0, 704, 120);
          mirror.drawImage(plate, 0, 584, 704, 120, 0, 0, 704, 120);
          echo.style.opacity = 0.32 * fade;
          reflection.style.opacity = 0.32 * (1 - fade);
        }
      }
      frame = requestAnimationFrame(paint);
    }
    function clear() {
      clearTimeout(retire);
      if (reflection) reflection.style.removeProperty("opacity");
      reflection = null;
      plate.remove();
      echo.remove();
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      clear();
      if (!image || !visible || reduced.matches || document.hidden || document.documentElement.classList.contains("has-entry-open")) {
        return;
      }
      if (!image.complete || !image.naturalWidth || !image.isConnected) return;
      var kind = image.src.split("/").pop().split(".")[0];
      if (!Object.prototype.hasOwnProperty.call(scenes, kind)) return;
      scene = scenes[kind](ctx);
      plate.style.transition = echo.style.transition = "none";
      plate.style.opacity = echo.style.opacity = 0;
      image.parentNode.appendChild(plate);
      if (mirror && (kind === "deep" || kind === "temporal")) {
        reflection = image.parentNode.querySelector(".sleeve-reflection");
        image.parentNode.appendChild(echo);
      }
      frame = requestAnimationFrame(paint);
    }
    function center(next) {
      if (image) image.removeEventListener("load", sync);
      image = next;
      time = 0;
      if (image) image.addEventListener("load", sync);
      // Freeze the outgoing print at the start of the turn. Blend it back
      // into the static artwork before a new cover reaches centre.
      if (!image && plate.isConnected && !reduced.matches) {
        cancelAnimationFrame(frame);
        clearTimeout(retire);
        plate.style.transition = echo.style.transition = "opacity 140ms ease-out";
        plate.style.opacity = echo.style.opacity = 0;
        retire = setTimeout(clear, 150);
      } else sync();
    }
    if (window.IntersectionObserver) {
      observer = new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        sync();
      });
      observer.observe(stage);
    }
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("atelier:entered", sync);
    reduced.addEventListener("change", sync);
    return {
      center: center,
      destroy: function () {
        center(null);
        clear();
        if (observer) observer.disconnect();
        document.removeEventListener("visibilitychange", sync);
        document.removeEventListener("atelier:entered", sync);
        reduced.removeEventListener("change", sync);
      },
    };
  };
  // The calling card shares the animated sea from Mysteries of the Deep.
  window.atelierSleeves.waves = waves;
})();
