(function () {
  "use strict";

  var counter = document.getElementById("project-visits");
  var total = document.getElementById("visit-total");
  if (!counter || !total || !window.fetch) return;
  if (location.origin !== "https://mezosky.github.io" || !/^\/voyager\/(index\.html)?$/.test(location.pathname)) return;

  function showVisits() {
    if (document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", showVisits);

    var dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
    if (navigator.globalPrivacyControl || dnt === "1" || dnt === "yes") return;

    // One visit per tab session. Fall back to a read if storage is blocked.
    var key = "voyager:counted";
    var count = false;
    try {
      count = !navigator.webdriver && !sessionStorage.getItem(key);
    } catch (error) {}

    var url = "https://abacus.jasoncameron.dev/" + (count ? "hit" : "get") + "/mezosky.github.io/voyager";
    var options = { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" };
    if (window.AbortSignal && AbortSignal.timeout) options.signal = AbortSignal.timeout(4500);

    fetch(url, options)
      .then(function (response) {
        if (response.ok) return response.json();
      })
      .then(function (data) {
        if (!data || !Number.isSafeInteger(data.value) || data.value < 0) return;
        total.textContent = data.value.toLocaleString("en-US") + (data.value === 1 ? " visit" : " visits");
        counter.hidden = false;
        if (count) sessionStorage.setItem(key, "1");
      })
      .catch(function () {
        // An unavailable counter should leave the footer unchanged.
      });
  }

  if (document.visibilityState === "visible") showVisits();
  else document.addEventListener("visibilitychange", showVisits);
})();
