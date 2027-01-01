(() => {
  "use strict";
  const scene = document.querySelector("#bird-finale .bird-finale-stage");
  if (!scene) return;
  const part = (name) => scene.querySelector("." + name);

  // The title has its own perched portrait. Only its head moves, via CSS.
  const badge = document.querySelector(".hero-puffin");
  if (badge) {
    const bird = document.createElementNS(scene.namespaceURI, "svg");
    bird.setAttribute("viewBox", "-117 -213 241 250");
    bird.setAttribute("aria-hidden", "true");
    const portrait = part("puffin-perched").cloneNode(true);
    portrait.removeAttribute("transform");
    portrait.querySelector("clipPath").id = "hero-puffin-profile";
    portrait.querySelector("image").setAttribute("clip-path", "url(#hero-puffin-profile)");
    bird.appendChild(portrait);
    badge.appendChild(bird);
  }

  if (!part("waddle-mask")) return;

  // Keep the illustrated face, tail and body of the original flight sheet.
  // Attach the two wings independently at the shoulder so that the body
  // never shifts between the two rows of the sprite as the bird flaps.
  function rigWings(tile) {
    const node = (parent, name, attrs) => {
      const item = document.createElementNS(scene.namespaceURI, name);
      for (const key of Object.keys(attrs)) item.setAttribute(key, attrs[key]);
      parent.appendChild(item);
      return item;
    };
    const image = tile.querySelector("image");
    const clip = node(tile, "clipPath", { id: "flight-torso" });
    node(clip, "path", { d: "M0 294L100 302 140 318Q200 335 248 301L290 247Q335 201 405 207L500 217V454H0Z" });
    image.setAttribute("clip-path", "url(#flight-torso)");
    // Keep the connecting feathers free to swing past the sides of the tile.
    tile.setAttribute("overflow", "visible");
    const far = node(tile, "g", {});
    const feather = (wing, d, fill, stroke = "#171628", width = 4.5) =>
      node(wing, "path", { d, fill, stroke, "stroke-width": width, "stroke-linejoin": "round" });
    feather(
      far,
      "M209 286Q165 255 146 229Q132 209 165 219Q136 185 148 171L178 185Q146 143 155 124Q158 119 185 145Q164 99 176 85Q179 81 206 125Q187 62 209 45Q220 56 242 99Q225 32 260 18C269 14 259 60 274 137Q301 254 271 296Z",
      "url(#flight-feather)"
    );
    feather(
      far,
      "M270 279Q229 276 190 236L212 242Q173 194 191 192L216 207Q183 142 196 140Q205 141 220 168Q201 108 212 108L242 151Q219 87 236 75Q253 108 272 173Q303 255 270 279Z",
      "#28273f",
      "#171628",
      3
    );
    feather(far, "M259 24Q254 102 276 182Q260 151 253 118Q238 45 259 24Z", "#fff0db", "none");
    feather(tile, "M74 311Q121 309 154 306Q215 275 287 255L315 324 270 353 156 366Q102 355 75 326L102 326Z", "#28273f");
    tile.appendChild(image);
    const near = node(tile, "g", {});
    feather(
      near,
      "M291 305Q269 282 256 246C239 171 178 147 167 27Q166 10 155 25Q122 57 159 134Q110 24 112 82Q111 118 145 162C92 98 88 97 97 147Q102 170 129 192Q76 147 95 181Q108 219 141 227Q83 197 104 229Q116 247 151 255Q100 236 135 265Q151 277 171 279Q114 275 168 299Q145 305 187 318Q249 338 291 305Z",
      "url(#flight-feather)"
    );
    feather(near, "M168 74Q192 162 219 189Q203 155 178 86L166 27Q163 14 160 31Q158 43 168 74Z", "#fff0db", "none");
    feather(
      near,
      "M285 310Q231 332 211 308Q206 302 219 302Q183 286 201 279Q155 247 183 256Q152 226 183 236Q152 184 177 198Q157 129 176 151Q160 95 183 121Q176 88 196 127Q237 188 249 240Q259 282 285 310Z",
      "#302e48",
      "#171628",
      3
    );
    feather(
      near,
      "M283 310Q239 296 225 265Q232 271 242 272Q209 249 214 235L226 237Q203 210 209 195Q215 196 221 203Q191 153 203 145Q234 190 248 246Q255 280 283 310Z",
      "#1b1d35",
      "none"
    );
    feather(near, "M281 306Q243 281 226 203Q234 211 249 250Q252 277 281 306Z", "#f4dcc6", "none");
    return { near, far };
  }
  const penguin = part("waddler");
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

  const wings = rigWings(tile);
  // Mutate each transform in place, avoiding SVG string parsing and
  // geometry attribute changes on both shadows on every frame.
  function motion(el, ...ops) {
    const list = el.transform.baseVal;
    list.clear();
    const previous = [];
    const items = ops.map(() => list.appendItem(scene.createSVGTransform()));
    return (...values) => {
      let i = 0;
      for (let k = 0; k < ops.length; k++) {
        const arity = ops[k] === "setRotate" ? 3 : 2;
        const a = values[i],
          b = values[i + 1],
          c = values[i + 2];
        if (a !== previous[i] || b !== previous[i + 1] || (arity === 3 && c !== previous[i + 2])) {
          items[k][ops[k]](a, b, c);
          previous[i] = a;
          previous[i + 1] = b;
          if (arity === 3) previous[i + 2] = c;
        }
        i += arity;
      }
    };
  }
  const shift = "setTranslate",
    turn = "setRotate",
    scale = "setScale";
  const move = motion(penguin, shift, scale);
  const walkShadow = motion(shadow, shift, scale);
  const turnMask = motion(part("waddle-mask"), shift, scale);
  const gaze = motion(part("waddle-pupils"), shift);
  const beak = motion(part("waddle-beak"), shift);
  const bib = motion(part("waddle-bib"), shift);
  const tips = [...scene.querySelectorAll(".waddle-tip")].map((tip) => motion(tip, turn));
  const stepFoot = [...feet].map((foot) => motion(foot, shift, turn, shift, scale));
  const sway = motion(body, shift, turn);
  const watch = motion(head, turn);
  const balanceFront = motion(wing, shift, turn);
  const balanceRear = motion(far, shift, turn);
  const squint = motion(eyes, shift, scale, shift);
  const perch = motion(roost, shift, scale);
  const walkToes = toes.slice(0, 2).map((foot) => motion(foot, shift));
  const rockShadow = motion(perchShadow, shift);
  const breathe = motion(chest, shift, scale, turn);
  const peek = motion(bill, turn);
  const tuck = motion(folded, turn);
  const soar = motion(puffin, shift, scale);
  const bank = motion(facing, turn);
  const nearWing = motion(wings.near, turn);
  const farWing = motion(wings.far, turn, shift, scale);
  const fade = (el, n) => {
    const opacity = n === 0 ? "0" : n === 1 ? "1" : n.toFixed(3);
    if (el.getAttribute("opacity") !== opacity) el.setAttribute("opacity", opacity);
  };
  const perchX = perchShadow.cx.baseVal.value;
  const shadowX = shadow.cx.baseVal.value;
  function waddle(time, compact) {
    const phase = time % 5;
    const side = time < 5 ? -1 : 1;
    const size = compact ? 1.29 : 1;
    const distance = compact ? 132 : 158;
    const steps = compact ? 7 : 9;
    const stride = distance / steps;
    const origin = side === -1 ? 173 + distance : 173;
    // A short double-support pause lets the head lead each turn.
    const cycle = steps * min(1, max(0, (phase - 0.57) / 3.46));
    const index = min(steps - 1, Math.floor(cycle));
    const u = cycle - index;
    const swing = ease((u - 0.06) / 0.86);
    const lift = sin(PI * swing);
    const lead = index % 2 === 0 ? side : -side;
    const hipProgress = index + u * 0.72 + 0.28 * ease(u);
    const x = origin + side * stride * hipProgress;
    const hop = bump(phase, 4.55, 0.31);
    const heading = side * cos(PI * ease((phase - 4.1) / 0.69));
    const torso = side * cos(PI * ease((phase - 4.23) / 0.64));
    const footYaw = side * cos(PI * ease((phase - 4.29) / 0.52));
    move(x, 268 - 10 * hop, size, size);
    const stretch = size * (1 - 0.12 * hop);
    walkShadow(x - shadowX * stretch, 0, stretch, 1);
    // Each planted ankle stays fixed in world space for the other foot's
    // entire swing. The opening and closing steps are half the normal length.
    stepFoot.forEach((foot, i) => {
      const leg = i ? 1 : -1;
      const active = leg === lead;
      const start = max(0, index - 1);
      const end = min(steps, index + 1);
      const close = !active && index === steps - 1 ? ease((phase - 4.03) / 0.23) : 0;
      const contact = active ? start + (end - start) * swing : index + close;
      const dx = (side * stride * (contact - hipProgress)) / size;
      const roll = active ? side * lift * (13 + 12 * cos(PI * swing)) : 0;
      foot(leg * 26 + dx, -(active ? 11 * lift : 6 * sin(PI * close)), roll, 0, -6, footYaw * 5, 0, 0.88, 1);
    });
    // The torso rolls toward the planted leg, while the neck counterbalances.
    const weight = -lead * lift;
    const lean = weight * 4.8;
    const breath = sin(PI * time) * 0.72;
    sway(weight * 3, -2.8 * lift - breath + 3 * bump(phase, 4.23, 0.17), lean, 0, -24);
    bib(torso * 8, 0);
    watch(-0.63 * lean - 3 * sin(PI * time * 0.8) - 6 * bump(time, 4.98, 0.59), 0, -103);
    turnMask(heading * 13, 0, 1 - abs(heading) * 0.095, 1);
    gaze(heading * 2.2, 0);
    beak(heading * 6, 0);
    const swingArm = sin(cycle * PI);
    const trail = sin((cycle - 0.17) * PI) * sin((PI * cycle) / steps);
    const wave = 24 * bump(time, 5.15, 0.46);
    const opening = 7 * hop + 2 * sin(PI * time);
    balanceRear(-torso * 6, 0, opening + 14 * swingArm - wave, -4, -5);
    balanceFront(-torso * 6, 0, opening - 14 * swingArm, -4, -5);
    tips[0](-7 * trail - 5 * hop, 20, 31);
    tips[1](7 * trail - 5 * hop, 20, 31);
    const eye = 1 - 0.97 * max(bump(time, 1.07, 0.088), bump(time, 4.5, 0.081), bump(time, 7.8, 0.088));
    squint(0, -127, 1, eye, 0, 127);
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
    const launchX = (compact ? 692 : 664) + (compact ? 124 : 175) * (progress - walk);
    const landingY = 265;
    const flying = t >= 1.55 && t <= 6.36;
    fade(roost, flying ? 0 : 1);
    fade(puffin, flying ? 1 : 0);
    const returnTurn = bump(t, 7.06, 0.2) + bump(t, 9.55, 0.2);
    fade(perchShadow, 0.48 * (1 - air) * (1 - 0.34 * returnTurn));
    if (air < 1) rockShadow(launchX - perchX, 0);
    if (flying) {
      const rise = sin(PI * progress);
      const y = landingY - factor * 98 - (compact ? 123 : 120) * rise;
      const pitch = -24 * (1 - ease((t - 1.54) / 1.25)) + 9 * rise - 33 * ease((t - 5.75) / 0.61);
      const size = factor * (1 + 0.06 * rise);
      // Ease into the glide, then flare just before touchdown.
      const glide = ease((t - 3.15) / 0.39) - ease((t - 4.17) / 0.37);
      const beat = cos((t - 1.58) * 2.55 * 2 * PI);
      const down = 0.5 - 0.5 * (beat * (1 - glide) - glide * 0.07);
      const flap = down * (1 - ease((t - 6.03) / 0.29));
      soar(launchX, y + (1 - glide) * 3 * beat, size, size);
      bank(pitch, 0, 0);
      nearWing(-97 * flap, 262, 298);
      // Foreshorten the far wing when its feathers point away from the viewer.
      const fold = sin(PI * flap);
      const yaw = 8 + 148 * ease((flap - 0.23) / 0.58);
      farWing(yaw, 245, 280, 245 * 0.69 * fold, 280 * 0.6 * fold, 1 - 0.69 * fold, 1 - 0.6 * fold);
      return;
    }
    const steps = walk * 6 * PI;
    const stride = min(1, sin(walk * PI) * 3.2);
    const strideLift = stride * sin(steps) ** 2;
    const spring = bump(t, 1.34, 0.32) + 0.83 * bump(t, 6.6, 0.29);
    const puff = sin(t * PI * 2) * 0.012;
    const push = ease((t - 1.39) / 0.3) - ease((t - 6.19) / 0.31);
    const lean = 13 * ease((t - 1.04) / 0.5) - 13 * ease((t - 6.26) / 0.42) + 3 * stride * sin(steps);
    const hop = 13 * returnTurn + 4 * strideLift;
    const side = t >= 7.06 && t < 9.55 ? -1 : 1;
    const xScale = side * (1 - 0.76 * returnTurn ** 3);
    perch(launchX, landingY - 28 * push - hop, xScale * factor, factor);
    walkToes.forEach((foot, i) => {
      const beat = steps + PI * i;
      foot(-sin(beat) * stride * 9, -max(0, cos(beat)) * stride * 9);
    });
    fade(toes[2], 1 - stride);
    breathe(0, 11 * spring, 1 + 0.062 * spring, 1 + puff - 0.095 * spring, lean, 0, -18);
    peek(7 * sin(PI * t * 1.4) - 8 * bump(t, 0.8, 0.32) - 0.7 * lean, 0, -101);
    tuck(55 * push + 15 * spring + 2 * sin(PI * t * 0.8), -11, -94);
    const closed = max(bump(t, 0.52, 0.09), bump(t, 1.34, 0.09), bump(t, 6.6, 0.1));
    fade(blink, closed);
    fade(lid, closed);
  }
  function draw(seconds) {
    waddle(seconds % 10, small.matches);
    fly(seconds % 10, small.matches);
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
    const box = small.matches ? "0 -180 1000 524" : "0 -88 1000 432";
    if (scene.getAttribute("viewBox") !== box) scene.setAttribute("viewBox", box);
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
})();
