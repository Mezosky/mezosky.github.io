(() => {
  "use strict";
  const scene = document.querySelector("#bird-finale .bird-finale-stage");
  if (!scene) return;
  animate(scene, false);

  // Reuse both poses in the small opening illustration, with its own local flight path.
  const badge = document.querySelector(".hero-puffin");
  if (badge) {
    const bird = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    bird.setAttribute("viewBox", "606 -20 295 306");
    bird.setAttribute("aria-hidden", "true");
    for (const name of ["perch-shadow", "puffin-perched", "flyer"]) {
      bird.appendChild(scene.querySelector("." + name).cloneNode(true));
    }
    bird.querySelector("#puffin-profile").id = "hero-puffin-profile";
    bird.querySelector(".puffin-head image").setAttribute("clip-path", "url(#hero-puffin-profile)");
    badge.appendChild(bird);
    animate(bird, true);
  }

  function animate(scene, hero) {
    const part = (name) => scene.querySelector("." + name);
    const penguin = part("waddler"),
      direction = part("waddle-facing");
    const feet = scene.querySelectorAll(".waddle-foot");
    const body = part("waddle-body"),
      head = part("waddle-head"),
      eyes = part("waddle-eyes");
    const wing = part("waddle-wing"),
      shadow = part("waddle-shadow"),
      far = part("waddle-far-wing");
    const puffin = part("flyer"),
      facing = part("flyer-facing"),
      tile = part("flight-frame");
    const roost = part("puffin-perched"),
      chest = part("puffin-breast"),
      bill = part("puffin-head");
    const folded = part("puffin-folded"),
      blink = part("puffin-blink"),
      lid = part("puffin-lid");
    const perchShadow = part("perch-shadow");
    const toes = [...scene.querySelectorAll(".puffin-feet path")];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const small = matchMedia("(max-width: 600px)");
    const { sin, cos, PI, max, min, abs } = Math;
    const ease = (x) => (1 - cos(PI * min(1, max(0, x)))) / 2;
    const bump = (t, c, r) => 1 - ease(abs(t - c) / r);
    const transform = (el, value) => el.setAttribute("transform", value);
    const poses = [0, 0, 1, 2, 3, 4, 4, 5, 2, 1];
    let lastPose;
    function pose(number) {
      if (lastPose === number) return;
      lastPose = number;
      // The six PowerPoint frames use two vertical baselines for the shoulder.
      tile.setAttribute("viewBox", [512 * (number % 3), number < 3 ? 0 : 512, 512, 512].join(" "));
      tile.setAttribute("y", number < 3 ? -136 : -95.5);
    }
    function waddle(time, compact) {
      const phase = time % 5,
        back = time >= 5;
      const stepTime = ease((phase - 0.65) / 3.52);
      const progress = back ? 1 - stepTime : stepTime;
      const hop = bump(phase, 4.54, 0.32);
      const sign = phase >= 4.54 !== back ? -1 : 1;
      const x = (compact ? 305 : 331) - progress * (compact ? 132 : 158);
      const step = stepTime * PI * (compact ? 6 : 10);
      const speed = min(1, sin(PI * stepTime) * 2.7);
      const size = compact ? 1.29 : 1;
      const bob = sin(step) ** 2;
      transform(penguin, "translate(" + x + " " + (268 - 14 * hop) + ") scale(" + size + ")");
      shadow.setAttribute("cx", x);
      shadow.setAttribute("rx", size * (54 - 10 * hop));
      transform(direction, "scale(" + sign * (1 - 0.2 * hop ** 5) + " 1)");
      // On the swing phase, the moving foot clears the ice and its toe lifts.
      feet.forEach((foot, i) => {
        const k = step + i * PI,
          lift = max(0, cos(k)) * speed;
        const dx = -8 * sin(k);
        transform(foot, "translate(" + dx + " " + -9 * lift + ") rotate(" + lift * 12 + " " + (i ? 18 : -29) + " -10)");
      });
      const lean = speed * 3.9 * sin(step);
      transform(body, "translate(0 " + (-3.5 * bob - sin(PI * time) * 0.8) + ") rotate(" + lean + " 0 -28)");
      const look = 3 * sin(step * 2) - 4 * sin(PI * time * 0.8) - 5 * bump(time, 4.95, 0.62);
      transform(head, "rotate(" + look + " -5 -99)");
      const balance = 15 * speed * cos(step) + 4 * sin(PI * time);
      transform(wing, "rotate(" + (balance - 3 + 46 * bump(time, 5.2, 0.53)) + " 35 -88)");
      transform(far, "rotate(" + balance + " -36 -90)");
      const opening = 1 - 0.97 * max(bump(time, 1.07, 0.088), bump(time, 4.5, 0.081), bump(time, 7.8, 0.088));
      transform(eyes, "translate(0 -127) scale(1 " + opening + ") translate(0 127)");
    }
    function fly(t, compact) {
      const factor = compact ? 1.28 : 1;
      // Take off towards OOD, land on the far end of the rock and walk back.
      // The bird never reverses its horizontal direction in midair.
      const lift = ease((t - 1.48) / 0.19);
      const rest = ease((t - 6.27) / 0.18);
      const air = lift - rest;
      const progress = ease((t - 1.48) / 4.97);
      const walk = ease((t - 7.23) / 2.12);
      const returning = !hero && t >= 7.06 && t < 9.55;
      const side = returning ? -1 : 1;
      const returnTurn = hero ? 0 : bump(t, 7.06, 0.2) + bump(t, 9.55, 0.2);
      const steps = walk * 6 * PI;
      const stride = hero ? 0 : min(1, sin(walk * PI) * 3.2);
      const strideLift = stride * sin(steps) ** 2;
      const launchX = hero ? 752 : (compact ? 692 : 664) + (compact ? 124 : 175) * (progress - walk);
      const landingY = 265;
      const spring = bump(t, 1.34, 0.32) + 0.83 * bump(t, 6.6, 0.29);
      const puff = sin(t * PI * 2) * 0.012;
      const push = ease((t - 1.39) / 0.3) - ease((t - 6.19) / 0.31);
      const lean = 17 * ease((t - 1.04) / 0.62) - 17 * ease((t - 6.26) / 0.42) + 3 * stride * sin(steps);
      const hop = 13 * returnTurn + 4 * strideLift;
      const xScale = side * max(0.06, 1 - returnTurn ** 3);
      transform(roost, "translate(" + launchX + " " + (landingY - 28 * push - hop) + ") scale(" + xScale * factor + " " + factor + ")");
      toes.forEach((foot, i) => {
        if (i === 2) {
          foot.setAttribute("opacity", 1 - stride);
          return;
        }
        const beat = steps + PI * i;
        transform(foot, "translate(" + -sin(beat) * stride * 9 + " " + -max(0, cos(beat)) * stride * 9 + ")");
      });
      perchShadow.setAttribute("cx", launchX);
      transform(
        chest,
        "translate(0 " + 11 * spring + ") scale(" + (1 + 0.062 * spring) + " " + (1 + puff - 0.095 * spring) + ") rotate(" + lean + " 0 -18)"
      );
      transform(bill, "rotate(" + (7 * sin(PI * t * 1.4) - 8 * bump(t, 0.8, 0.32) - 0.7 * lean) + " 0 -101)");
      transform(folded, "rotate(" + (55 * push + 15 * spring + 2 * sin(PI * t * 0.8)) + " -11 -94)");
      const closed = +(max(bump(t, 0.52, 0.09), bump(t, 1.34, 0.09), bump(t, 6.6, 0.1)) > 0.38);
      blink.setAttribute("opacity", closed);
      lid.setAttribute("opacity", closed);
      roost.setAttribute("opacity", air < 0.5 ? 1 : 0);
      perchShadow.setAttribute("opacity", 0.48 * (1 - air) * (1 - 0.34 * returnTurn));
      puffin.setAttribute("opacity", air >= 0.5 ? 1 : 0);
      if (air < 0.5) return;
      const rise = sin(PI * progress);
      const x = hero ? 738 + 42 * progress : launchX;
      const y = hero ? 174 - 52 * rise : landingY - factor * 98 - (compact ? 123 : 120) * rise;
      const glide = t > 3.48 && t < 4.24;
      const beating = ((t - 1.47) * 3.2 + 1) % 1;
      const pitch = -27 * (1 - ease((t - 1.54) / 1.25)) + 9 * sin(progress * PI) - 33 * ease((t - 5.75) / 0.61);
      const size = factor * (1 + 0.06 * rise);
      transform(puffin, "translate(" + x + " " + (y + (glide ? 0 : 3 * cos(beating * 2 * PI))) + ") scale(" + size + ")");
      transform(facing, "rotate(" + pitch + ")");
      pose(glide ? 2 : t < 1.7 || t > 6.24 ? 0 : poses[Math.floor(10 * beating)]);
    }
    function draw(seconds) {
      if (!hero) waddle(seconds % 10, small.matches);
      fly(seconds % 10, !hero && small.matches);
    }
    let visible = false,
      timer = null,
      start = null,
      elapsed = 0;
    function tick(now) {
      if (start === null) start = now - elapsed;
      elapsed = now - start;
      draw(elapsed / 1000);
      timer = requestAnimationFrame(tick);
    }
    function sync() {
      if (!hero) scene.setAttribute("viewBox", small.matches ? "0 -180 1000 524" : "0 -88 1000 432");
      if (timer !== null) cancelAnimationFrame(timer);
      timer = start = null;
      if (reduced.matches) draw(0);
      else if (visible && !document.hidden) timer = requestAnimationFrame(tick);
      else draw(elapsed / 1000);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        ([entry]) => {
          // Wait until both perches have scrolled into view before the first takeoff.
          if (!entry.isIntersecting) {
            visible = false;
            elapsed = 0;
          } else if (entry.intersectionRatio >= 0.69 || entry.intersectionRect.height >= innerHeight * 0.68) visible = true;
          sync();
        },
        { threshold: [0, 0.25, 0.5, 0.69, 0.8] }
      ).observe(scene);
    } else visible = true;
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    small.addEventListener("change", sync);
    sync();
  }
})();
