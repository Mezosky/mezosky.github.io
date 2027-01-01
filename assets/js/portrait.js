/* The photograph is always in the DOM. Print its luminance in type once,
 * leaving a photographic centre and a ragged edge of individual characters. */
(function () {
  "use strict";
  var cleanup;
  function print(figure) {
    var photo = figure.querySelector("img");
    var button = figure.querySelector("button");
    var canvas = figure.querySelector("canvas");
    var ctx = canvas.getContext("2d");
    if (!ctx || !photo.naturalWidth) return;
    var cols = 119,
      rows = 72;
    var small = document.createElement("canvas");
    small.width = cols;
    small.height = rows;
    var pen = small.getContext("2d");
    if (!pen) return;
    pen.imageSmoothingQuality = "high";
    pen.drawImage(photo, 0, 0, cols, rows);
    var pixels;
    try {
      pixels = pen.getImageData(0, 0, cols, rows).data;
    } catch (e) {
      return;
    }
    var ink = " .:;+-=i!?|/txX%&#@";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "15px monospace";
    ctx.fillStyle = "#edc58e";
    ctx.clearRect(0, 0, 1080, 1080);
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var k = (y * cols + x) * 4;
        var v = (pixels[k] * 0.27 + pixels[k + 1] * 0.63 + pixels[k + 2] * 0.1) / 255;
        var u = (x + 0.5) / cols,
          w = (y + 0.5) / rows;
        var d = Math.hypot((u - 0.48) * 1.86, (w - 0.49) * 1.79);
        var grain = 0.5 + 0.5 * Math.sin(x * 93.17 + y * 179.57 + 27 * Math.cos(x * y * 0.77));
        var fade = Math.min(1, Math.max(0, (0.96 - d) * 4.6 + (grain - 0.5) * 1.13)) * Math.min(1, 18 * w, 18 * (1 - w), 18 * u, 18 * (1 - u));
        if (!fade) continue;
        var value = Math.min(1, Math.max(0, (v - 0.07) * 1.14 + (grain - 0.5) * 0.092));
        ctx.globalAlpha = fade * (0.29 + value * 0.62);
        ctx.fillText(ink[Math.round(value * (ink.length - 1))], u * 1080, w * 1080);
      }
    }
    figure.style.setProperty("--photo", "url(" + JSON.stringify(photo.currentSrc || photo.src) + ")");
    figure.classList.add("is-printed");
    button.hidden = false;
  }

  function bind() {
    if (cleanup) cleanup();
    cleanup = null;
    var page = document.querySelector(".atelier-about");
    if (!page) return;
    var clock = page.querySelector("time[data-zone]");
    var timer;
    if (clock && clock.dataset.zone) {
      var dial = clock.previousElementSibling;
      var format = new Intl.DateTimeFormat("en-GB", { timeZone: clock.dataset.zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      function tick() {
        var now = new Date();
        var text = format.format(now);
        clock.textContent = text;
        clock.dateTime = now.toISOString();
        var hands = dial.querySelectorAll("path"),
          hour = Number(text.slice(0, 2)),
          minute = Number(text.slice(-2));
        hands[0].setAttribute("transform", "rotate(" + (hour * 30 + minute / 2) + " 12 12)");
        hands[1].setAttribute("transform", "rotate(" + minute * 6 + " 12 12)");
        clock.hidden = false;
        dial.removeAttribute("hidden");
        timer = window.setTimeout(tick, 60000 - now.getSeconds() * 1000 - now.getMilliseconds() + 25);
      }
      tick();
    }
    var figure = page.querySelector(".atelier-portrait");
    if (figure) {
      var photo = figure.querySelector("img");
      var button = figure.querySelector("button");
      var box = figure.querySelector(".portrait-print");
      var still = window.matchMedia("(prefers-reduced-motion: reduce)");
      var loaded = function () {
        print(figure);
      };
      if (photo.complete) loaded();
      else photo.addEventListener("load", loaded, { once: true });
      button.addEventListener("click", function () {
        var show = figure.classList.toggle("is-photo");
        button.querySelector("span").textContent = show ? "View ASCII portrait" : "View photograph";
      });
      box.addEventListener("pointermove", function (event) {
        if (still.matches || event.pointerType === "touch" || figure.classList.contains("is-photo")) return;
        var bounds = box.getBoundingClientRect();
        box.style.setProperty("--px", event.clientX - bounds.left + "px");
        box.style.setProperty("--py", event.clientY - bounds.top + "px");
      });
      box.addEventListener("pointerleave", function () {
        box.style.removeProperty("--px");
        box.style.removeProperty("--py");
      });
    }
    cleanup = function () {
      window.clearTimeout(timer);
      if (figure) photo.removeEventListener("load", loaded);
    };
  }
  bind();
  document.addEventListener("atelier:navigated", bind);
})();
