/* The bibliography is server-rendered. Bind controls to the current archive
 * on both the initial load and page swaps that leave the player running. */
(function () {
  "use strict";

  function copyCitation(button) {
    var code = button.parentNode.querySelector("pre");
    var label = button.querySelector("span");
    function selectText() {
      var selection = window.getSelection();
      selection.selectAllChildren(code);
      label.textContent = "Selected for copying";
    }
    if (!navigator.clipboard) {
      selectText();
      return;
    }
    navigator.clipboard.writeText(code.textContent.trim()).then(function () {
      label.textContent = "Copied";
      window.setTimeout(function () {
        label.textContent = "Copy BibTeX";
      }, 2200);
    }, selectText);
  }

  function shelf(archive, items) {
    var flow = archive.querySelector(".paper-flow");
    var stage = flow.querySelector(".sleeve-stage");
    var steps = flow.querySelector(".sleeve-steps");
    var views = archive.querySelector(".paper-views");
    var status = flow.querySelector("[role=status]");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    var art = window.atelierSleeves && window.atelierSleeves(stage, reduced);
    var albums = items.map(function (item) {
      var paper = item.querySelector(".paper");
      var title = paper.querySelector("h3");
      var link = title.querySelector("a");
      var cover = document.createElement("a");
      var step = document.createElement("button");
      var img = document.createElement("img");
      var text = title.textContent.trim();
      cover.className = "sleeve";
      cover.draggable = false;
      cover.setAttribute("aria-label", "Open " + text);
      if (link) {
        cover.href = link.href;
        cover.target = link.target;
        cover.rel = link.rel;
      }
      var preview = paper.querySelector(".paper-preview");
      img.alt = "";
      img.draggable = false;
      img.loading = "lazy";
      img.width = img.height = 704;
      if (paper.dataset.sleeve || preview) {
        img.src = paper.dataset.sleeve || preview.src;
        img.onerror = function () {
          if (preview && img.src !== preview.src) reflection.src = img.src = preview.src;
          else cover.textContent = text;
        };
        cover.appendChild(img);
        var reflection = img.cloneNode();
        reflection.className = "sleeve-reflection";
        cover.appendChild(reflection);
      } else cover.textContent = text;
      step.type = "button";
      step.setAttribute("aria-label", "Show " + text);
      stage.appendChild(cover);
      steps.appendChild(step);
      return { item: item, paper: paper, cover: cover, step: step, title: text, image: img };
    });
    var active = albums[0];
    var pool = albums;
    var covers = true;
    // Keep unwrapped positions during a drag so crossing the ends is seamless.
    var position = 0,
      target = 0,
      frame,
      last = 0;
    var drag,
      suppress = false;
    var wheelTime = -Infinity;

    function wrap(n) {
      return ((n % pool.length) + pool.length) % pool.length;
    }
    function offset(index, origin) {
      if (pool.length <= 2) return index - origin;
      var d = wrap(index - origin);
      return d > pool.length / 2 ? d - pool.length : d;
    }

    // Project each sleeve about its own centre. The closest neighbours pivot
    // towards the reader. Farther records overlap, with the active one in front.
    function draw() {
      var cutoff = Math.min(3, pool.length / 2);
      pool.forEach(function (album, i) {
        var delta = offset(i, position);
        var distance = Math.abs(delta);
        var tilt = Math.min(1, distance);
        var sign = delta < 0 ? -1 : 1;
        var x = 0.79 * tilt + 0.327 * Math.max(0, distance - 1);
        var alpha = pool.length <= 2 ? 1 : Math.max(0, Math.min(1, (cutoff - distance) * 2));
        var card = album.cover;
        card.style.opacity = alpha;
        card.style.zIndex = Math.max(0, Math.round(100 - distance * 24));
        card.style.pointerEvents = alpha < 0.35 ? "none" : "";
        card.style.transform =
          "translateX(" +
          (x * sign * 100).toFixed(3) +
          "%) perspective(860px) rotateY(" +
          (-sign * tilt * 53).toFixed(2) +
          "deg) scale(" +
          (1 - tilt * 0.155 - 0.035 * Math.max(0, distance - 1)).toFixed(4) +
          ")";
        card.style.setProperty("--shade", Math.min(0.68, tilt * 0.18 + Math.max(0, distance - 1) * 0.19).toFixed(3));
      });
    }

    function animate(now) {
      frame = null;
      if (!archive.isConnected || !covers) return;
      var dt = last ? Math.min(64, now - last) : 16;
      last = now;
      position += (target - position) * (1 - Math.exp(-dt / 86));
      if (Math.abs(position - target) < 0.002 || reduced.matches) position = target;
      draw();
      if (target !== position) frame = requestAnimationFrame(animate);
      else {
        last = 0;
        if (art) art.center(active.image);
      }
    }

    function select(index, instant) {
      if (art) art.center(null);
      var previous = active;
      active = pool[wrap(index)];
      target = pool.length <= 2 ? wrap(index) : index;
      var selected = pool.indexOf(active);
      if (covers && previous !== active && document.activeElement === previous.cover) {
        active.cover.setAttribute("aria-hidden", "false");
        active.cover.focus({ preventScroll: true });
      }
      pool.forEach(function (album) {
        var current = album === active;
        album.item.hidden = covers && !current;
        album.step.setAttribute("aria-pressed", current ? "true" : "false");
        album.cover.setAttribute("aria-hidden", current ? "false" : "true");
        album.cover.tabIndex = current ? 0 : -1;
        album.cover.setAttribute("aria-current", current ? "true" : "false");
      });
      archive.querySelectorAll(".paper-index ol.bibliography").forEach(function (list) {
        list.hidden = !list.querySelector("li:not([hidden])");
        var year = list.previousElementSibling;
        if (year && year.tagName === "H2") year.hidden = covers || list.hidden;
      });
      if (!covers) return;

      status.textContent = selected + 1 + " of " + pool.length + ". " + active.title;
      if (instant || reduced.matches) {
        cancelAnimationFrame(frame);
        last = frame = 0;
        position = target;
        draw();
        if (art) art.center(active.image);
      } else if (!frame) frame = requestAnimationFrame(animate);
    }

    function update() {
      cancelAnimationFrame(frame);
      frame = last = 0;
      drag = null;
      stage.classList.remove("is-dragging");
      var option = archive.querySelector('.paper-filter [aria-pressed="true"]');
      var kind = option ? option.dataset.kind : "all";
      pool = albums.filter(function (album) {
        var show = kind === "all" || album.paper.dataset.paper === kind;
        album.cover.hidden = album.step.hidden = album.item.hidden = !show;
        if (!show) {
          album.step.setAttribute("aria-pressed", "false");
          album.cover.removeAttribute("aria-current");
          album.cover.setAttribute("aria-hidden", "true");
          album.cover.tabIndex = -1;
        }
        return show;
      });
      if (!pool.length) return;
      flow.hidden = !covers;
      flow.querySelector(".sleeve-nav").hidden = pool.length < 2;
      archive.classList.toggle("has-covers", covers);
      views.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", (b.dataset.view === "covers") === covers ? "true" : "false");
      });
      select(Math.max(0, pool.indexOf(active)), true);
    }

    function move(direction) {
      select(target + direction);
    }
    function choose(album) {
      select(target + offset(pool.indexOf(album), target));
    }
    // Research links land on the cited article in the complete bibliography.
    function showLinkedPaper() {
      if (location.hash === "#list") {
        covers = false;
        update();
        return true;
      }
      var linked = document.getElementById(location.hash.slice(1));
      var found = albums.find(function (a) {
        return a.paper.contains(linked);
      });
      if (!found) return false;
      covers = false;
      active = found;
      var all = archive.querySelector('[data-kind="all"]');
      if (all && all.getAttribute("aria-pressed") !== "true") all.click();
      else update();
      found.paper.scrollIntoView({ behavior: "instant" });
      return true;
    }
    views.hidden = false;
    views.addEventListener("click", function (event) {
      var view = event.target.closest("button");
      if (!view) return;
      covers = view.dataset.view === "covers";
      update();
    });
    flow.querySelector(".sleeve-prev").addEventListener("click", function () {
      move(-1);
    });
    flow.querySelector(".sleeve-next").addEventListener("click", function () {
      move(1);
    });
    albums.forEach(function (a) {
      a.step.addEventListener("click", function () {
        choose(a);
      });
      a.cover.addEventListener("click", function (event) {
        if (suppress || active !== a) {
          event.preventDefault();
          if (!suppress) {
            choose(a);
            a.cover.focus({ preventScroll: true });
          }
        }
      });
    });
    flow.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "ArrowLeft") move(-1);
      else if (event.key === "ArrowRight") move(1);
      else if (event.key === "Home") choose(pool[0]);
      else if (event.key === "End") choose(pool[pool.length - 1]);
      else return;
      event.preventDefault();
      if (steps.contains(event.target)) active.step.focus({ preventScroll: true });
    });

    // Leave vertical scrolling and pinch zoom to the browser.
    stage.addEventListener("pointerdown", function (event) {
      if (!event.isPrimary || event.button !== 0 || pool.length < 2) return;
      if (event.pointerType === "mouse" && event.target !== active.cover) event.preventDefault();
      suppress = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, origin: target, stride: active.cover.offsetWidth * 0.76, moved: false };
    });
    stage.addEventListener("pointermove", function (event) {
      if (!drag || drag.id !== event.pointerId) return;
      var dx = drag.x - event.clientX;
      if (!drag.moved) {
        if (event.buttons === 0) {
          drag = null;
          return;
        }
        if (Math.abs(dx) < 6) return;
        if (Math.abs(event.clientY - drag.y) > Math.abs(dx)) {
          drag = null;
          return;
        }
        stage.setPointerCapture(event.pointerId);
        stage.classList.add("is-dragging");
        if (art) art.center(null);
        drag.moved = suppress = true;
        cancelAnimationFrame(frame);
        frame = last = 0;
      }
      if (!reduced.matches) {
        position = drag.origin + dx / drag.stride;
        if (pool.length === 2) position = Math.min(1, Math.max(0, position));
        draw();
      }
    });
    function release(event) {
      // Touch first captures the link itself. Its release bubbles when the
      // stage takes ownership, before the user's swipe is finished.
      if (event.type === "lostpointercapture" && event.target !== stage) return;
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.moved) {
        var d = (drag.x - event.clientX) / drag.stride;
        var advance = event.type !== "pointerup" || Math.abs(d) < 0.16 ? 0 : Math.sign(d) * Math.max(1, Math.round(Math.abs(d)));
        stage.classList.remove("is-dragging");
        select(drag.origin + advance);
        window.setTimeout(function () {
          suppress = false;
        }, 0);
      }
      drag = null;
    }
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("lostpointercapture", release);
    stage.addEventListener(
      "wheel",
      function (event) {
        var dx = event.deltaX || (event.shiftKey && event.deltaY);
        if (event.ctrlKey || !dx || (!event.shiftKey && Math.abs(dx) <= Math.abs(event.deltaY)) || pool.length < 2) return;
        event.preventDefault();
        var now = performance.now();
        if (Math.abs(dx) > 3 && now - wheelTime > 160) move(dx > 0 ? 1 : -1);
        if (Math.abs(dx) > 3 || now - wheelTime < 160) wheelTime = now;
      },
      { passive: false }
    );
    if (!showLinkedPaper()) update();
    window.addEventListener("hashchange", showLinkedPaper);
    document.addEventListener("atelier:navigated", function cleanup() {
      if (archive.isConnected) return;
      if (art) art.destroy();
      window.removeEventListener("hashchange", showLinkedPaper);
      document.removeEventListener("atelier:navigated", cleanup);
      cancelAnimationFrame(frame);
    });
    return update;
  }

  function bind() {
    var archive = document.querySelector(".paper-archive");
    if (!archive || !archive.querySelector(".paper-flow") || archive.hasAttribute("data-bound")) return;
    archive.setAttribute("data-bound", "");
    var filters = archive.querySelector(".paper-filter");
    var options = archive.querySelectorAll(".paper-filter button");
    var items = Array.from(archive.querySelectorAll(".paper-index ol.bibliography > li"));
    if (!items.length) return;
    var update = shelf(archive, items);

    options.forEach(function (option) {
      var kind = option.dataset.kind;
      var count = kind === "all" ? items.length : archive.querySelectorAll('[data-paper="' + kind + '"]').length;
      option.querySelector("span").textContent = count;
      option.hidden = !count;
      option.addEventListener("click", function () {
        options.forEach(function (other) {
          other.setAttribute("aria-pressed", other === option ? "true" : "false");
        });
        update();
      });
    });
    if (filters) filters.hidden = false;

    archive.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-copy-bib")) {
        copyCitation(button);
      } else if (button.closest(".paper-cover")) {
        button.parentNode.querySelector("img").click();
      } else if (button.matches(".paper-actions [aria-controls]")) {
        var reveal = button.getAttribute("aria-expanded") === "false";
        button
          .closest(".paper")
          .querySelectorAll("[aria-controls]")
          .forEach(function (trigger) {
            var open = trigger === button && reveal;
            trigger.setAttribute("aria-expanded", open ? "true" : "false");
            var panel = document.getElementById(trigger.getAttribute("aria-controls"));
            panel.hidden = !open;
            if (open && panel.getBoundingClientRect().top > window.innerHeight - 150) {
              button.scrollIntoView({ block: "center" });
            }
          });
      }
    });
  }

  document.addEventListener("atelier:navigated", bind);
  bind();
})();
