(function () {
  "use strict";
  var root = document.querySelector("#webcontex");
  if (!root) return;
  function $(s) {
    return root.querySelector(s);
  }
  var stages = [
    [
      "Define what counts as familiar",
      "Start with the known classes. On ImageNet, that means 1,000 names, including “daisy”.",
      "The search needs no images or labels from the target outlier test set.",
    ],
    [
      "Find concepts outside the label set",
      "WordNet links words by meaning. We exclude known classes, their ancestors and their descendants. A candidate must be at least two links from the nearest known class.",
      "“Rose” survives the filter and becomes a search term.",
    ],
    [
      "Search for photos",
      "We turn a surviving concept into queries such as “rose photo” and search Wikimedia Commons. We discard small, invalid or duplicate files within each retrieval batch.",
      "The search term can match several subjects, as the three photos below show.",
    ],
    [
      "Save the scores once",
      "Frozen CLIP extracts features and layer scores for both the known images and the retrieved examples. We cache them for training.",
      "All 5,078 retrieved training images share one label, “outlier”.",
    ],
    [
      "Teach the router what to trust",
      "Each expert averages a different set of layer scores. The router learns which experts favor acceptance on known images and rejection on web images.",
      "CLIP stays frozen. At test time, Voyager needs only the input image and the known class prompts.",
    ],
  ];
  function select(i, pan) {
    var part = stages[i];
    root.querySelectorAll("[data-context-step]").forEach(function (g) {
      g.classList.toggle("is-selected", Number(g.getAttribute("data-context-step")) === i);
      g.setAttribute("aria-pressed", String(Number(g.getAttribute("data-context-step")) === i));
    });
    $("#ctx-step-select").value = String(i);
    $("#ctx-stage").textContent = "Step " + (i + 1) + " of 5";
    $("#ctx-part-title").textContent = part[0];
    $("#ctx-part-copy").textContent = part[1];
    $("#ctx-part-note").textContent = part[2];
    if (pan) {
      var frame = $(".ctx-pipeline-scroll");
      frame.scrollTo({ left: ((i * 220 + 95) * $(".ctx-pipeline").clientWidth) / 1080 - frame.clientWidth / 2, behavior: "auto" });
    }
  }
  root.querySelectorAll("[data-context-step]").forEach(function (g) {
    g.addEventListener("click", function () {
      select(Number(g.getAttribute("data-context-step")), false);
    });
    g.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        select(Number(g.getAttribute("data-context-step")), false);
      }
    });
  });
  $("#ctx-step-select").addEventListener("change", function () {
    select(Number(this.value), true);
  });
  $("#ctx-step-select").disabled = false;
  select(0, false);
})();
