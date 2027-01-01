/* Keep the local time on About in sync across soft navigations. */
(function () {
  "use strict";
  var timer;
  function bind() {
    window.clearTimeout(timer);
    var clock = document.querySelector(".atelier-about time[data-zone]");
    if (!clock || !clock.dataset.zone) return;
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
  bind();
  document.addEventListener("atelier:navigated", bind);
})();
