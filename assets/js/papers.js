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

  function bind() {
    var archive = document.querySelector(".paper-archive");
    if (!archive || archive.hasAttribute("data-bound")) return;
    archive.setAttribute("data-bound", "");
    var filters = archive.querySelector(".paper-filter");
    var options = filters.querySelectorAll("button");
    var items = archive.querySelectorAll(".paper-index li");
    var groups = archive.querySelectorAll("ol.bibliography");

    options.forEach(function (option) {
      var kind = option.dataset.kind;
      var count = kind === "all" ? items.length : archive.querySelectorAll('[data-paper="' + kind + '"]').length;
      option.querySelector("span").textContent = count;
      option.hidden = !count;
      option.addEventListener("click", function () {
        options.forEach(function (other) {
          other.setAttribute("aria-pressed", other === option ? "true" : "false");
        });
        items.forEach(function (item) {
          item.hidden = kind !== "all" && item.querySelector("[data-paper]").dataset.paper !== kind;
        });
        groups.forEach(function (list) {
          var empty = !list.querySelector("li:not([hidden])");
          list.hidden = empty;
          list.previousElementSibling.hidden = empty;
        });
      });
    });
    filters.hidden = false;

    archive.addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-copy-bib")) {
        copyCitation(button);
      } else if (button.closest(".paper-cover")) {
        button.parentNode.querySelector("img").click();
      } else if (button.hasAttribute("aria-controls")) {
        var reveal = button.getAttribute("aria-expanded") === "false";
        button
          .closest(".paper")
          .querySelectorAll("[aria-controls]")
          .forEach(function (trigger) {
            var open = trigger === button && reveal;
            trigger.setAttribute("aria-expanded", open ? "true" : "false");
            document.getElementById(trigger.getAttribute("aria-controls")).hidden = !open;
          });
      }
    });
  }

  document.addEventListener("atelier:navigated", bind);
  bind();
})();
