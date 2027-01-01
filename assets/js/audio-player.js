/**
 * The player persists across page swaps. Remember the visitor's choice, track
 * and position for full page loads within the same session.
 */
(function () {
  "use strict";

  var CHOICE = "atelier:audio";
  var TRACK = "atelier:audio-track";
  var TIME = "atelier:audio-time";

  var player = document.querySelector("[data-player]");
  if (!player) {
    return;
  }

  var tracks;
  try {
    tracks = JSON.parse(player.getAttribute("data-player-tracks"));
  } catch (error) {
    return;
  }
  if (!tracks || !tracks.length) {
    return;
  }

  var audio = player.querySelector("[data-player-audio]");
  var toggle = player.querySelector("[data-player-toggle]");
  var next = player.querySelector("[data-player-next]");
  var number = player.querySelector("[data-player-track]");
  var seek = player.querySelector("[data-player-seek]");
  var label = player.querySelector("[data-player-clock]");
  var lengthLabel = player.querySelector("[data-player-length]");
  var stamped = 0;
  var entry = document.querySelector("[data-entry]");
  var index = 0;
  var lastFocus = null;

  function store(key, value) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch (error) {
      /* private mode: nothing is remembered, which is fine */
    }
  }

  function read(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  var canvas = player.querySelector("[data-player-meter]");
  var brush = canvas.getContext("2d");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var context, analyser, spectrum, animation;
  var lastFrame = 0;
  // A quiet waveform when stopped. During playback, read 28 frequency bands
  // from the same media element. No extra download or microphone access.
  var rest = [2, 4, 3, 6, 9, 5, 3, 5, 8, 12, 9, 6, 4, 7, 10, 6, 3, 5, 7, 4, 6, 9, 6, 3, 5, 3, 4, 2];
  var levels = rest.slice();

  function enableMeter() {
    var AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine || (reduced.matches && !context) || !brush) return;
    if (!context) {
      try {
        context = new AudioEngine();
        analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.78;
        spectrum = new Uint8Array(analyser.frequencyBinCount);
        var source = context.createMediaElementSource(audio);
        source.connect(context.destination);
        source.connect(analyser);
      } catch (error) {
        // Native playback and seeking also work without a spectrum analyser.
        analyser = null;
      }
    }
    if (context && context.state !== "running") context.resume().catch(function () {});
  }

  function draw(live) {
    if (!brush) return;
    var position = audio.duration > 0 ? audio.currentTime / audio.duration : 0;
    var progress = Math.round(canvas.width * position);
    brush.clearRect(0, 0, canvas.width, canvas.height);
    if (live) analyser.getByteFrequencyData(spectrum);
    var start = 1;
    for (var i = 0; i < rest.length; i++) {
      var height = rest[i];
      if (live) {
        // Narrow bands in the bass, progressively wider ones in the treble.
        var end = Math.max(start + 1, Math.round(Math.pow(300, (i + 1) / rest.length)));
        var sum = 0;
        for (var j = start; j < end; j++) sum += spectrum[j];
        var level = sum / (end - start) / 255;
        var target = 2 + 25 * level * level;
        height = levels[i] += (target - levels[i]) * (target > levels[i] ? 0.65 : 0.27);
        start = end;
      }
      var x = i * 8;
      brush.fillStyle = x < progress ? "#f0cf95" : position ? "#89765a" : "#c09a63";
      brush.fillRect(x + 2, 28 - Math.round(height), 4, 2 * Math.round(height));
    }
    if (position) {
      brush.fillStyle = "#fff1d8";
      brush.fillRect(Math.min(progress, canvas.width - 2), 2, 2, 52);
    }
  }

  function frame(now) {
    if (now - lastFrame >= 1000 / 24) {
      draw(true);
      lastFrame = now;
    }
    animation = requestAnimationFrame(frame);
  }

  function syncMeter() {
    cancelAnimationFrame(animation);
    animation = null;
    if (!audio.paused && !audio.ended && analyser && !document.hidden && !reduced.matches) {
      animation = requestAnimationFrame(frame);
    } else {
      draw(false);
    }
  }

  function clock(seconds) {
    seconds = Math.floor(seconds);
    return Math.floor(seconds / 60) + ":" + (seconds % 60 < 10 ? "0" : "") + (seconds % 60);
  }

  function updateTime() {
    var duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    seek.disabled = duration <= 0;
    if (duration > 0 && (Number(seek.max) !== Math.floor(duration) || label.textContent !== clock(audio.currentTime) || !lengthLabel.textContent)) {
      seek.max = Math.floor(duration);
      seek.value = Math.floor(audio.currentTime);
      label.textContent = clock(audio.currentTime);
      lengthLabel.textContent = " / " + clock(duration);
      seek.setAttribute("aria-valuetext", label.textContent + lengthLabel.textContent);
    }
    if (!animation) draw(false);
  }

  function text(key, fallback) {
    return window.atelierText ? window.atelierText("music." + key, fallback) : fallback;
  }

  function trackTitle(track) {
    return track.title.replace(/^Track (\d+)$/, text("track", "Track") + " $1");
  }

  function render() {
    var on = !audio.paused && !audio.ended;
    var title = trackTitle(tracks[index]);
    player.classList.toggle("is-playing", on);
    number.textContent = (index < 9 ? "0" : "") + (index + 1);
    number.title = title;
    toggle.title = (on ? text("pause", "Pause") : text("play", "Play")) + " " + title;
    toggle.setAttribute("aria-label", toggle.title);
    seek.setAttribute("aria-label", text("seek", "Seek in") + " " + title);
    if (next) {
      next.title = text("next", "Next track") + " · " + trackTitle(tracks[(index + 1) % tracks.length]);
      next.setAttribute("aria-label", next.title);
    }
    syncMeter();
  }

  function load(at, time) {
    index = ((at % tracks.length) + tracks.length) % tracks.length;
    audio.src = tracks[index].src;
    if (time) audio.currentTime = time;
    stamped = time;
    store(TRACK, String(index));
    store(TIME, String(time));
    seek.disabled = true;
    label.textContent = clock(time);
    lengthLabel.textContent = "";
    render();
  }

  function play() {
    if (audio.error) load(index, 0);
    var attempt = audio.play();
    if (attempt && typeof attempt.catch === "function") {
      attempt.catch(render);
    }
  }

  function advance(resume) {
    load(index + 1, 0);
    if (resume) play();
  }

  function closeEntry() {
    if (!entry) {
      return;
    }
    entry.hidden = true;
    document.documentElement.classList.remove("has-entry-open");
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus();
    }
    // Lets the scramble script resolve whatever is now visible.
    document.dispatchEvent(new CustomEvent("atelier:entered"));
  }

  function openEntry() {
    if (!entry) {
      return;
    }
    lastFocus = document.activeElement;
    entry.hidden = false;
    document.documentElement.classList.add("has-entry-open");
    var accept = entry.querySelector("[data-entry-accept]");
    if (accept) {
      accept.focus();
    }
  }

  // Include the language selector in the invitation’s focus cycle.
  function trapFocus(event) {
    var focusable = entry.querySelectorAll("button, select");
    if (!focusable.length) {
      return;
    }
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  document.addEventListener("atelier:language", render);
  document.addEventListener("visibilitychange", syncMeter);
  reduced.addEventListener("change", syncMeter);
  audio.addEventListener("play", render);
  audio.addEventListener("pause", render);
  audio.addEventListener("error", render);
  audio.addEventListener("durationchange", updateTime);
  audio.addEventListener("timeupdate", function () {
    updateTime();
    if (Math.abs(audio.currentTime - stamped) >= 1) {
      stamped = audio.currentTime;
      store(TIME, String(stamped));
    }
  });
  audio.addEventListener("ended", function () {
    advance(true);
  });

  seek.addEventListener("input", function () {
    audio.currentTime = Number(seek.value);
    updateTime();
  });
  if (next) {
    next.addEventListener("click", function () {
      advance(!audio.paused);
    });
  }

  toggle.addEventListener("click", function () {
    if (audio.paused) {
      enableMeter();
      store(CHOICE, "on");
      play();
    } else {
      store(CHOICE, "off");
      audio.pause();
    }
  });

  if (entry) {
    entry.querySelector("[data-entry-accept]").addEventListener("click", function () {
      enableMeter();
      store(CHOICE, "on");
      closeEntry();
      play();
    });
    entry.querySelector("[data-entry-decline]").addEventListener("click", function () {
      store(CHOICE, "off");
      closeEntry();
    });
    entry.addEventListener("click", function (event) {
      if (event.target === entry) {
        store(CHOICE, "off");
        closeEntry();
      }
    });
    document.addEventListener("keydown", function (event) {
      if (entry.hidden) {
        return;
      }
      if (event.key === "Escape") {
        store(CHOICE, "off");
        closeEntry();
      } else if (event.key === "Tab") {
        trapFocus(event);
      }
    });
  }

  var choice = read(CHOICE);
  load(parseInt(read(TRACK), 10) || 0, parseFloat(read(TIME)) || 0);
  player.hidden = false;

  if (choice === "on") {
    // Resume natively. Attach Web Audio only on a gesture so a suspended
    // context cannot silence a restored track on mobile browsers.
    play();
    var restoreMeter = function () {
      document.removeEventListener("pointerup", restoreMeter);
      document.removeEventListener("keydown", restoreMeter);
      if (!audio.paused && !context) {
        enableMeter();
        syncMeter();
      }
    };
    document.addEventListener("pointerup", restoreMeter);
    document.addEventListener("keydown", restoreMeter);
  } else if (choice !== "off") {
    openEntry();
  }
})();
