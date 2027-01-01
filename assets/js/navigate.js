/**
 * Soft navigation.
 *
 * Internal links swap the page in place instead of reloading the document. The
 * reason is the audio player: a full load destroys the <audio> element, so music
 * would stop on every click no matter how quickly the next page restored it. The
 * player, the invitation and the header live outside the swapped region, so they
 * simply keep running.
 *
 * Everything degrades honestly. Links are real hrefs, so without JavaScript — or
 * if a fetch fails, or the response is not a page of this site — the browser does
 * an ordinary navigation.
 *
 * After each swap `atelier:navigated` is dispatched; the backdrop and the text
 * effects listen for it and rebind to the new markup.
 */
(function () {
  "use strict";

  var SHELL = "[data-page-shell]";
  var BACKDROP = ".ascii-field, .about-sea";
  // Body classes that belong to the running page rather than to the markup. The
  // fetched document is always in its pre-JavaScript state, so it carries
  // `page-preload` — the class that holds the shell at opacity 0 until the page is
  // revealed. Copying it verbatim leaves every page after the first one invisible.
  var RUNTIME_CLASSES = ["page-preload", "page-ready", "is-page-leaving"];
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var parser = new DOMParser();
  var token = 0;

  if (!window.fetch || !window.history || !window.history.pushState) {
    return;
  }

  function internal(link) {
    if (!link) {
      return false;
    }
    var href = link.getAttribute("href");
    if (!href || href.charAt(0) === "#") {
      return false;
    }
    if (
      link.hasAttribute("download") ||
      link.getAttribute("target") === "_blank" ||
      link.getAttribute("data-toggle") === "dropdown" ||
      link.hasAttribute("data-no-page-transition")
    ) {
      return false;
    }
    if (/^(mailto:|tel:|javascript:)/i.test(href)) {
      return false;
    }

    var url;
    try {
      url = new URL(link.href, window.location.href);
    } catch (error) {
      return false;
    }
    if (url.origin !== window.location.origin) {
      return false;
    }
    // Files served alongside the site (PDFs, the standalone paper page) are not
    // pages of this layout; let the browser fetch them normally.
    if (!/\/$|\.html?$/.test(url.pathname)) {
      return false;
    }
    // Same page, different anchor: that is the browser's job.
    if (url.pathname === window.location.pathname && url.search === window.location.search) {
      return false;
    }
    return url;
  }

  function fields() {
    return document.querySelectorAll(BACKDROP);
  }

  function swap(doc) {
    var incomingShell = doc.querySelector(SHELL);
    var currentShell = document.querySelector(SHELL);
    if (!incomingShell || !currentShell) {
      return false;
    }

    document.title = doc.title;

    // Take the new page's classes, but keep the ones that describe where this
    // document is in its own lifecycle.
    var carried = RUNTIME_CLASSES.filter(function (name) {
      return document.body.classList.contains(name);
    });
    document.body.className = doc.body.className;
    RUNTIME_CLASSES.forEach(function (name) {
      document.body.classList.remove(name);
    });
    carried.forEach(function (name) {
      document.body.classList.add(name);
    });

    // The backdrop differs per page and sits outside the shell, so replace it too.
    var incomingFields = doc.querySelectorAll(BACKDROP);
    var existing = fields();
    for (var i = 0; i < existing.length; i += 1) {
      existing[i].parentNode.removeChild(existing[i]);
    }
    for (var f = 0; f < incomingFields.length; f += 1) {
      currentShell.parentNode.insertBefore(document.importNode(incomingFields[f], true), currentShell);
    }

    // Navigation carries the current-page marker.
    var incomingNav = doc.querySelector(".atelier-nav");
    var currentNav = document.querySelector(".atelier-nav");
    if (incomingNav && currentNav) {
      currentNav.parentNode.replaceChild(document.importNode(incomingNav, true), currentNav);
    }

    currentShell.innerHTML = incomingShell.innerHTML;
    return true;
  }

  // The collapsed navigation lives in the header, which is never swapped, so on a
  // phone it would stay open on top of the page just arrived at. A full load used
  // to close it for us. Go through Bootstrap so its own state stays in step; fall
  // back to the classes it toggles if the plugin is not there.
  function closeMenu() {
    var menu = document.getElementById("navbarNav");
    if (!menu) return;
    var toggler = document.querySelector('[data-target="#navbarNav"]');
    var bootstrap = window.jQuery && window.jQuery.fn && window.jQuery.fn.collapse;
    // A nearby destination can arrive before the expanding menu finishes.
    // Bootstrap ignores hide during that transition, leaving the heading covered.
    if (bootstrap && menu.classList.contains("collapsing") && toggler && toggler.getAttribute("aria-expanded") === "true") {
      window.jQuery(menu).one("shown.bs.collapse", closeMenu);
      return;
    }
    if (!menu.classList.contains("show")) return;
    if (bootstrap) {
      window.jQuery(menu).collapse("hide");
      return;
    }
    menu.classList.remove("show");
    if (toggler) {
      toggler.classList.add("collapsed");
      toggler.setAttribute("aria-expanded", "false");
    }
  }

  // A small mouse-wheel notch can fall short of the browser's snap threshold
  // on a tall display. Help at section boundaries only. Leave touch, zoom,
  // horizontal cover browsing and the interior of long sections to the browser.
  var lastWheel = 0,
    lockUntil = 0,
    distance = 0,
    direction = 0;
  function pageWheel(event) {
    if (
      !document.body.classList.contains("atelier-home") ||
      event.defaultPrevented ||
      !event.cancelable ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
      document.documentElement.classList.contains("has-entry-open") ||
      document.querySelector("dialog[open]") ||
      event.target.closest("input, textarea, select, [role=dialog], .navbar, ninja-keys")
    )
      return;

    var now = performance.now(),
      step = Math.sign(event.deltaY);
    var continuing = now - lastWheel < 155 && direction === step;
    lastWheel = now;
    if (now < lockUntil || (continuing && lockUntil)) {
      event.preventDefault();
      return;
    }
    if (!continuing) distance = 0;
    direction = step;
    lockUntil = 0;
    var sections = document.querySelectorAll(".atelier-home > .atelier-hero, .atelier-home > .atelier-section");
    var target;
    for (var i = 0; i < sections.length; i++) {
      var section = sections[i],
        bounds = section.getBoundingClientRect();
      var inset = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      if (step === -1 && Math.abs(bounds.top - inset) < 3 && i > 0) {
        target = sections[i - 1];
        break;
      }
      if (step === 1 && bounds.top <= inset + 2 && Math.abs(bounds.bottom - innerHeight) < 3) {
        target = sections[i + 1] || document.querySelector("body > footer");
        break;
      }
    }
    if (!target) return;
    event.preventDefault();
    distance += Math.abs(event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (distance < 26) return;
    distance = 0;
    lockUntil = now + (reducedMotion.matches ? 100 : 480);
    target.scrollIntoView({
      block: target.tagName === "FOOTER" ? "end" : step < 0 ? "nearest" : "start",
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  }
  document.addEventListener("wheel", pageWheel, { passive: false });

  function settle(hash) {
    if (hash) {
      var target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }

  function announce() {
    document.body.classList.remove("is-page-leaving");
    document.dispatchEvent(new CustomEvent("atelier:navigated"));
  }

  function go(url, push) {
    var mine = ++token;
    var delay = reducedMotion.matches ? 0 : 220;

    document.body.classList.add("is-page-leaving");

    var fetched = fetch(url.href, { credentials: "same-origin" }).then(function (response) {
      if (!response.ok) {
        throw new Error("status " + response.status);
      }
      return response.text();
    });

    var waited = new Promise(function (resolve) {
      window.setTimeout(resolve, delay);
    });

    Promise.all([fetched, waited])
      .then(function (results) {
        if (mine !== token) {
          return;
        }
        var doc = parser.parseFromString(results[0], "text/html");
        if (!swap(doc)) {
          throw new Error("no page shell");
        }
        if (push) {
          window.history.pushState({ atelier: true }, "", url.href);
        }
        closeMenu();
        settle(url.hash);
        announce();
      })
      .catch(function () {
        // Anything unexpected: hand it back to the browser.
        window.location.assign(url.href);
      });
  }

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    var url = internal(event.target.closest("a[href]"));
    if (!url) {
      return;
    }
    event.preventDefault();
    go(url, true);
  });

  window.addEventListener("popstate", function () {
    go(new URL(window.location.href), false);
  });
})();
