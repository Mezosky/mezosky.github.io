/* The English markup is the fallback. Translate in place so a change keeps
 * the current paper, research topic, page position and music player intact. */
(function () {
  "use strict";

  var originals = new WeakMap();
  var translations = JSON.parse(document.getElementById("atelier-translations").dataset.messages);
  var language = "en";
  var englishTitle = document.title;
  var searchItems;
  var cv, cvText;
  var fields = ["aria-label", "aria-roledescription", "title", "alt", "placeholder"];
  var storageKey = "atelier:language";
  var choices = ["en", "zh", "es"];

  try {
    var stored = localStorage.getItem(storageKey);
    if (choices.indexOf(stored) !== -1) language = stored;
  } catch (_) {
    // Storage is optional, including in private browsing.
  }

  function text(key, fallback) {
    return (translations[key] && translations[key][language]) || fallback;
  }
  window.atelierText = text;

  function original(node, key, value) {
    if (!originals.has(node)) originals.set(node, {});
    var record = originals.get(node);
    if (!(key in record)) record[key] = value;
    return record[key];
  }

  function translateCV() {
    var data = document.getElementById("cv-translations");
    if (!data) {
      cv = cvText = null;
      return;
    }
    if (cv !== data) {
      cv = data;
      cvText = JSON.parse(data.dataset.messages);
    }
    // The existing resume templates render free text from JSON alongside
    // links, dates and proper names, which retain their original spelling.
    var walker = document.createTreeWalker(document.querySelector(".cv"), NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var source = original(node, "text", node.nodeValue);
      var key = source.trim().replace(/\s+/g, " ");
      if (key === "Languages" && node.parentElement.closest(".list-group-category")) key = "Programming languages";
      if (cvText[key]) node.nodeValue = source.replace(source.trim(), cvText[key][language] || source.trim());
    }
    var headings = document.querySelectorAll(".cv h3");
    document.querySelectorAll("#toc-sidebar a").forEach(function (link, i) {
      if (headings[i]) link.textContent = headings[i].textContent;
    });
  }

  function translateSearch() {
    var search = document.querySelector("ninja-keys");
    if (!search || !search.data) return;
    if (!searchItems) searchItems = search.data;
    var labels = {
      "nav-home": "site.home",
      "nav-about": "nav.about",
      "nav-publications": "nav.publications",
      "nav-cv": "profile.cv",
      "socials-email": "site.mail",
      "socials-google-scholar": "profile.scholar",
    };
    search.data = searchItems.map(function (item) {
      var next = Object.assign({}, item);
      if (labels[item.id]) next.title = text(labels[item.id], item.title);
      if (item.section === "Navigation") next.section = text("site.pages", item.section);
      if (item.section === "Socials") next.section = text("site.social", item.section);
      if (item.id === "nav-about") next.description = text("site.bio", item.description);
      if (item.id === "nav-publications") next.description = text("site.pubs", item.description);
      return next;
    });
  }

  function apply() {
    document.documentElement.lang = language;
    document.querySelectorAll(".site-language").forEach(function (picker) {
      picker.querySelector("select").value = language;
      picker.hidden = false;
    });
    document.querySelectorAll("[data-i18n]").forEach(function (node) {
      node.textContent = text(node.dataset.i18n, original(node, "text", node.textContent));
    });
    // Only repository-authored messages use markup, for emphasis and links.
    document.querySelectorAll("[data-i18n-html]").forEach(function (node) {
      node.innerHTML = text(node.dataset.i18nHtml, original(node, "html", node.innerHTML));
    });
    fields.forEach(function (field) {
      var attribute = "data-i18n-" + field;
      document.querySelectorAll("[" + attribute + "]").forEach(function (node) {
        node.setAttribute(field, text(node.getAttribute(attribute), original(node, field, node.getAttribute(field))));
      });
    });
    document.title = englishTitle.replace(/^(About|Publications|CV)\b/, function (name) {
      return text(name === "CV" ? "profile.cv" : "nav." + name.toLowerCase(), name);
    });
    translateCV();
    translateSearch();
  }

  document.querySelectorAll(".site-language select").forEach(function (select) {
    select.addEventListener("change", function () {
      if (language === select.value || choices.indexOf(select.value) === -1) return;
      language = select.value;
      try {
        localStorage.setItem(storageKey, language);
      } catch (_) {}
      apply();
      document.dispatchEvent(new CustomEvent("atelier:language", { detail: language }));
    });
  });
  document.addEventListener("atelier:navigated", function () {
    englishTitle = document.title;
    apply();
  });
  apply();
})();
