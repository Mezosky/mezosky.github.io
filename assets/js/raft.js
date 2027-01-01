/* Géricault, The Raft of the Medusa. A small articulated study over the
 * original painting. Coordinates are in the 1920 × 1311 reproduction. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var detach;
  var left = 960,
    top = 0,
    width = 680,
    height = 880,
    step = 8;
  var columns = width / step + 1;

  // Soft joint weights. A rigid core keeps each face, hand and shoulder
  // intact. The surrounding paint tapers back to rest at each support.
  function weight(x, y, cx, cy, rx, ry, core) {
    var u = (x - cx) / rx,
      v = (y - cy) / ry;
    var t = Math.max(0, Math.min(1, (1 - u * u - v * v) / (1 - core * core)));
    return t * t * (3 - 2 * t);
  }

  // Build the rig just once, with a separate pivot for each gesture.
  function rig() {
    var joints = [];
    function joint(px, py, mask) {
      var points = [];
      for (var y = top; y <= top + height; y += step) {
        for (var x = left; x <= left + width; x += step) {
          var w = mask(x, y);
          if (w > 0) points.push({ i: (((y - top) / step) * columns + (x - left) / step) * 2, x: (x - px) * w, y: (y - py) * w, w: w });
        }
      }
      joints.push(points);
    }

    // The signalman's hips and bracing hand stay on the barrel.
    joint(1326, 452, function (x, y) {
      return Math.max(weight(x, y, 1340, 285, 115, 196, 0.52), weight(x, y, 1347, 161, 198, 144, 0.62));
    });
    // The raised arm turns at the shoulder, then the cloth follows the wrist.
    joint(1311, 326, function (x, y) {
      return Math.max(weight(x, y, 1310, 234, 64, 108, 0.4), weight(x, y, 1352, 154, 200, 119, 0.66));
    });
    joint(1371, 188, function (x, y) {
      return weight(x, y, 1297, 138, 166, 107, 0.54);
    });
    // The second survivor leans after the first. His planted arm stays still.
    joint(1530, 634, function (x, y) {
      return weight(x, y, 1480, 486, 115, 176, 0.48) * Math.max(0, Math.min(1, (1530 - x) / 26));
    });
    joint(1470, 523, function (x, y) {
      return Math.max(weight(x, y, 1510, 420, 94, 105, 0.5), weight(x, y, 1470, 395, 113, 70, 0.66));
    });
    joint(1496, 391, function (x, y) {
      return weight(x, y, 1444, 394, 81, 67, 0.52);
    });
    // The open hand reaches from the cuff, clear of the diagonal rigging.
    joint(1124, 460, function (x, y) {
      return weight(x, y, 1173, 414, 85, 78, 0.49);
    });
    // A breath in the striped shirt and the arm reaching up from it.
    joint(1142, 818, function (x, y) {
      return weight(x, y, 1168, 699, 158, 153, 0.5);
    });
    joint(1230, 685, function (x, y) {
      return weight(x, y, 1318, 589, 97, 104, 0.48);
    });
    return joints;
  }

  function pose(joints, field, t) {
    field.fill(0);
    var index = 0;
    function turn(angle, rise) {
      var points = joints[index++];
      var s = Math.sin(-angle),
        c = Math.cos(angle) - 1;
      for (var i = 0; i < points.length; i++) {
        var p = points[i];
        field[p.i] += c * p.x - s * p.y;
        field[p.i + 1] += s * p.x + c * p.y + (rise || 0) * p.w;
      }
    }
    var signal = t * 1.38 + 0.21 * Math.sin(0.91 * t);
    var answer = t * 1.08 - 1.4 + 0.23 * Math.sin(1.44 * t);
    var breath = Math.sin(1.56 * t - 0.65);
    turn(0.034 * Math.sin(signal), 2.8 * Math.sin(signal - 0.45));
    turn(0.06 * Math.sin(signal - 0.35));
    turn(0.074 * Math.sin(signal - 0.86) + 0.021 * Math.sin(3.28 * t));
    turn(-0.021 * Math.sin(answer), 2.4 * Math.sin(answer));
    turn(-0.072 * Math.sin(answer - 0.26), 3.4 * Math.sin(answer - 0.26));
    turn(0.074 * Math.sin(2.1 * t - 2.6));
    turn(-0.119 * Math.sin(t * 1.22 + 0.46), 1.8 * Math.sin(t * 1.22 + 0.46));
    turn(0.017 * breath, 3.9 * breath);
    turn(-0.057 * Math.sin(t * 1.56 - 1.01), 2.6 * breath);
  }

  // Resample from the untouched source on every frame. Only tiles near a
  // moving joint need work. Bilinear sampling preserves subpixel movement.
  function painter(image, canvas) {
    canvas.width = width;
    canvas.height = height;
    var ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    ctx.drawImage(image, left, top, width, height, 0, 0, width, height);
    var frame = ctx.getImageData(0, 0, width, height);
    var rgb = frame.data;
    var source = new Uint8ClampedArray(rgb);
    var joints = rig();
    var field = new Float32Array(columns * (height / step + 1) * 2);
    var tiles = [];
    var moving = new Set();
    joints.forEach(function (points) {
      points.forEach(function (p) {
        moving.add(p.i);
      });
    });
    for (var y = 0; y < height; y += step) {
      for (var x = 0; x < width; x += step) {
        var a = ((y / step) * columns + x / step) * 2,
          b = a + columns * 2;
        if (moving.has(a) || moving.has(a + 2) || moving.has(b) || moving.has(b + 2)) tiles.push({ x: x, y: y, a: a, b: b });
      }
    }
    return function (t) {
      pose(joints, field, t);
      for (var n = 0; n < tiles.length; n++) {
        var tile = tiles[n],
          a = tile.a,
          b = tile.b;
        for (var j = 0; j < step; j++) {
          var v = j / step,
            u = 1 - v;
          var sx = u * field[a] + v * field[b],
            sy = u * field[a + 1] + v * field[b + 1];
          var dx = 1 + (u * field[a + 2] + v * field[b + 2] - sx) / step,
            dy = (u * field[a + 3] + v * field[b + 3] - sy) / step;
          sx += tile.x;
          sy += tile.y + j;
          var out = 4 * ((tile.y + j) * width + tile.x);
          for (var i = 0; i < step; i++, sx += dx, sy += dy, out += 4) {
            var ix = Math.floor(sx),
              iy = Math.floor(sy),
              fx = sx - ix,
              fy = sy - iy;
            var pos = 4 * (iy * width + ix),
              row = pos + 4 * width;
            for (var c = 0; c < 3; c++) {
              var upper = source[pos + c] + fx * (source[pos + 4 + c] - source[pos + c]);
              var lower = source[row + c] + fx * (source[row + 4 + c] - source[row + c]);
              rgb[out + c] = upper + fy * (lower - upper);
            }
          }
        }
      }
      ctx.putImageData(frame, 0, 0);
    };
  }

  function mount() {
    if (detach) detach();
    var image = document.querySelector(".about-sea__painting img");
    if (!image || reduced.matches) return;
    var canvas = document.createElement("canvas");
    var observer,
      sizeObserver,
      draw,
      request,
      disposed = false,
      visible = true,
      time = 0,
      last = 0;
    function fit() {
      var rect = image.getBoundingClientRect();
      var scale = Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
      var anchor = getComputedStyle(image).objectPosition.split(" ");
      var x = ((rect.width - scale * image.naturalWidth) * parseFloat(anchor[0])) / 100;
      var y = ((rect.height - scale * image.naturalHeight) * parseFloat(anchor[1])) / 100;
      canvas.style.left = x + left * scale + "px";
      canvas.style.top = y + top * scale + "px";
      canvas.style.width = width * scale + "px";
      canvas.style.height = height * scale + "px";
    }
    function tick(now) {
      if (disposed || !visible || document.hidden) return;
      if (!last || now - last >= 32) {
        time += last ? Math.min(now - last, 80) / 1000 : 0;
        draw(time);
        last = now;
      }
      request = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(request);
      last = 0;
      if (!disposed && visible && !document.hidden && draw) request = requestAnimationFrame(tick);
    }
    function start() {
      if (disposed || !image.isConnected || image.naturalWidth !== 1920 || image.naturalHeight !== 1311) return;
      draw = painter(image, canvas);
      if (!draw) return;
      fit();
      image.parentNode.appendChild(canvas);
      window.addEventListener("resize", fit);
      if (window.ResizeObserver) {
        sizeObserver = new ResizeObserver(fit);
        sizeObserver.observe(image);
      }
      document.addEventListener("visibilitychange", sync);
      if (window.IntersectionObserver) {
        observer = new IntersectionObserver(function (entries) {
          visible = entries[entries.length - 1].isIntersecting;
          sync();
        });
        observer.observe(canvas);
      }
      sync();
    }
    detach = function () {
      disposed = true;
      detach = null;
      cancelAnimationFrame(request);
      if (observer) observer.disconnect();
      if (sizeObserver) sizeObserver.disconnect();
      window.removeEventListener("resize", fit);
      document.removeEventListener("visibilitychange", sync);
      image.removeEventListener("load", start);
      canvas.remove();
    };
    if (image.complete) start();
    else image.addEventListener("load", start, { once: true });
  }
  mount();
  document.addEventListener("atelier:navigated", mount);
  reduced.addEventListener("change", mount);
})();
