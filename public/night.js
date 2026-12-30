// The story from the app's first start (StoryPlates in the app): someone walks through the night with a lantern, to a
// house where the light is on. The app shows six pictures. Here it is one long path, and the camera follows the walker.
// The picture is 428 units high.
"use strict";

const HEIGHT = 428, GROUND = 330, WAVE = 9, LANTERN = 74, START = -30;
const DARK = "#081126", COAT = "#D9503F";
/** The dark spots on the moon, each from one point to another, with its radius: as craters, and as the signs of the button. */
const SPOTS = {
  craters: [[-10, -9, -10, -9, 6], [9, 8, 9, 8, 8], [6, -15, 6, -15, 3.4]],
  pause: [[-7.5, -9, -7.5, 9, 4.4], [7.5, -9, 7.5, 9, 4.4], [7.5, -9, 7.5, -9, 4.4]],
  play: [[-4.5, -8, -4.5, 8, 5], [-4.5, 8, 9, 0, 5], [9, 0, -4.5, -8, 5]]
};
const DOOR = "M-10,0 V-31 A11,11 0 0 1 12,-31 V0 Z";
const HEART = "M0,3.4 C-1.6,1.9 -4.6,-.4 -4.6,-2.9 C-4.6,-4.7 -3.3,-5.8 -2,-5.8 C-1.1,-5.8 -.4,-5.3 0,-4.5 C.4,-5.3 1.1,-5.8 2,-5.8 C3.3,-5.8 4.6,-4.7 4.6,-2.9 C4.6,-.4 1.6,1.9 0,3.4 Z";

const noise = (i, seed) => Math.abs(Math.sin(i * seed + 4.7) * 43758.5) % 1;
const limit = (value, least = 0, most = 1) => Math.min(most, Math.max(least, value));
const smooth = (value) => (value = limit(value), value * value * (3 - 2 * value));

class Night {
  /** @param isHome show only the end of the path, with the house. Otherwise show all of it. */
  constructor(box, { isHome = false, isStill, onStep, button }) {
    Object.assign(this, { box, isHome, isStill, onStep, button, sign: "craters", spots: SPOTS.craters, dark: 0, camera: 0, x: START, target: null, speed: 34 });
    this.sky = box.appendChild(document.createElement("canvas"));
    this.stars = box.appendChild(document.createElement("div"));
    this.moon = box.appendChild(document.createElement("canvas"));
    this.land = box.appendChild(document.createElement("canvas"));
    this.top = box.appendChild(document.createElement("canvas"));
    this.stars.className = "stars";
    this.moon.className = "moon";
    this.texts = [...box.parentElement.querySelectorAll("h1 canvas, p, a")];
    Object.assign(this, { stride: 0, pace: 0, facing: 1, door: 0, gone: 0, hop: 0, time: 0, hearts: [], isSeen: false, isAwake: true });
    new ResizeObserver(() => this.measure()).observe(box);
    new IntersectionObserver(([it]) => { this.isSeen = it.isIntersecting; this.wake(); }).observe(box);
  }

  measure() {
    const { clientWidth: width, clientHeight: height } = this.box;
    if (!width || (width === this.shownWidth && height === this.shownHeight)) return;
    this.shownWidth = width;
    this.shownHeight = height;
    // More pixels than this make no visible difference, but they do make it slow
    const dots = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / (width * height)));
    this.scale = height / HEIGHT;
    this.width = width / this.scale;
    this.isNarrow = this.width < 420;
    // On a phone the ground is lower, so that the house has room under the text
    const low = this.isNarrow && !this.isHome;
    this.lower = low ? 22 : 0;
    this.size = low ? 1.15 : 1.42;
    this.floor = low ? 326 : 292;
    for (const canvas of [this.sky, this.land, this.top]) {
      canvas.width = width * dots;
      canvas.height = height * dots;
      canvas.getContext("2d").setTransform(this.scale * dots, 0, 0, this.scale * dots, 0, 0);
    }
    this.moon.width = this.moon.height = 104 * this.scale * dots;
    this.moon.style.width = this.moon.style.height = `${104 * this.scale}px`;
    if (this.button) this.button.style.width = this.button.style.height = `${68 * this.scale}px`;
    this.moon.getContext("2d").setTransform(this.scale * dots, 0, 0, this.scale * dots, 52 * this.scale * dots, 52 * this.scale * dots);

    this.first = this.isHome ? 620 : 0;
    this.last = this.isHome ? 620 : limit(this.width * 1.6, 560, 1250);
    const place = this.isHome ? Math.max(this.width * .64, this.width - 270) : Math.min(this.width * .64, this.width - 118);
    this.house = this.last + place;
    this.doorway = this.house + 5;
    this.rest = this.restingPlace();
    if (this.isEntering) {
      this.target = this.doorway;
      if (this.gone) this.x = this.doorway;
    }
    this.follow();
    this.paint();
  }

  /** The top of the first hill: nobody stops halfway up. */
  restingPlace() {
    let best = this.width * .4;
    for (let x = this.width * .3; x < this.width * .62; x += 2) if (this.groundAt(x) < this.groundAt(best)) best = x;
    return best;
  }

  colored(colors) {
    this.colors = colors;
    this.paint();
  }

  /** The camera follows the walker, but stops at both ends of the path. */
  follow() {
    this.camera = limit(this.x - this.width * .42, this.first, this.last);
  }

  /** How high the ground is. At the house it is level. */
  groundAt(x) {
    const ground = GROUND + this.lower + Math.sin(x / 74) * WAVE + Math.sin(x / 31 + 2) * WAVE * .35;
    if (!this.house) return ground;
    return ground + (this.floor - ground) * smooth(limit((x - this.house + 172) / 90) * limit((this.house + 236 - x) / 110));
  }

  /** Is there text here? Then no star, because it would look like a full stop. */
  isCovered(x, y) {
    const box = this.box.getBoundingClientRect(), px = x * this.scale + box.left, py = y * this.scale + box.top;
    return this.texts.some((text) => {
      const { left, top, right, bottom } = text.getBoundingClientRect();
      return px > left - 14 && px < right + 14 && py > top - 14 && py < bottom + 14;
    });
  }

  hill(c, color, height) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-6, HEIGHT + 6);
    for (let x = -6; x <= this.width + 6; x += 5) c.lineTo(x, height(x));
    c.lineTo(this.width + 6, HEIGHT + 6);
    c.fill();
  }

  /** The parts that don't move: the sky and everything in it. */
  paint() {
    if (!this.colors || !this.width) return;
    const c = this.sky.getContext("2d"), { sky, ground, star } = this.colors, w = this.width;
    // The last picture fades in from the page above it
    c.fillStyle = ground;
    c.fillRect(0, 0, w, HEIGHT);
    sky.forEach((color, i) => this.hill(c, color, (x) => i || this.isHome ? (this.isHome ? 14 : 30) + i * 52 + Math.sin(x / 60 + i * 2) * 9 : 0));
    const dot = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    this.stars.replaceChildren();
    if (star) for (let i = 0; i < 46 * Math.max(1, w / 300); i++) {
      const x = noise(i, 12.9898) * w, y = 32 + noise(i, 78.233) * 175, size = i % 7 ? .9 : 1.7;
      if (this.isCovered(x, y)) continue;
      if (i % 6) { dot(c, x, y, size, star); continue; }
      // A few of them twinkle
      const element = document.createElement("i");
      element.style.cssText = `left:${x / w * 100}%;top:${y / HEIGHT * 100}%;width:${size * 2 * this.scale}px;background:${star};animation-delay:-${(i * 1.7 % 5).toFixed(1)}s;animation-duration:${3 + i % 4}s`;
      this.stars.append(element);
    }
    this.paintMoon();
    this.paintLand();
    this.paintWalker();
  }

  paintMoon() {
    const c = this.moon.getContext("2d"), { moon, spot, ground } = this.colors;
    c.clearRect(-52, -52, 104, 104);
    c.fillStyle = moon;
    for (const [radius, strength] of [[50, .13], [34, 1]]) {
      c.globalAlpha = strength;
      c.beginPath();
      c.arc(0, 0, radius, 0, 7);
      c.fill();
    }
    c.strokeStyle = spot;
    // The signs are darker than the craters. A browser that doesn't know color-mix keeps the color of the craters
    c.strokeStyle = `color-mix(in srgb, ${ground} ${this.dark * 32}%, ${spot})`;
    c.lineCap = "round";
    for (const [x1, y1, x2, y2, r] of this.spots) {
      c.lineWidth = r * 2;
      c.beginPath();
      c.moveTo(x1, y1);
      // A line without any length would not be drawn
      c.lineTo(x2 + .01, y2);
      c.stroke();
    }
  }

  /** The moon is the button: its craters turn into the sign for pause or play. At home it is just the moon again. */
  turnMoon(seconds) {
    if (!this.button) return;
    const sign = this.gone > 0 || this.isEntering && !this.isWalking ? "craters" : this.isWalking ? "pause" : "play";
    if (sign !== this.sign) {
      this.sign = sign;
      this.button.disabled = sign === "craters";
      this.button.setAttribute("aria-label", sign === "pause" ? "Pause the walk" : "Continue the walk");
    }
    const spots = SPOTS[sign];
    this.isTurning = this.spots !== spots;
    if (!this.isTurning) return;
    const part = this.isStill() ? 1 : Math.min(1, seconds * 11);
    this.spots = this.spots.map((spot, i) => spot.map((it, n) => it + (spots[i][n] - it) * part));
    this.dark += ((sign !== "craters") - this.dark) * part;
    if (this.spots.every((spot, i) => spot.every((it, n) => Math.abs(it - spots[i][n]) < .05))) this.spots = spots;
    this.paintMoon();
  }

  /** The parts that pass by. Hills further away move more slowly. */
  paintLand() {
    if (!this.colors || !this.width) return;
    const c = this.land.getContext("2d"), { far, near, ground } = this.colors, w = this.width, camera = this.camera;
    const way = this.isHome ? 1 : camera / this.last;
    c.clearRect(0, 0, w, HEIGHT);
    const [x, y] = this.isHome ? [w * (this.isNarrow ? .2 : .115), this.isNarrow ? 176 : 108]
      : this.isNarrow ? [w * .77, 232 - 14 * way] : [w * (.79 + .09 * way), 118 - 54 * way];
    this.moon.style.translate = `${(x - 52) * this.scale}px ${(y - 52) * this.scale}px`;
    if (this.button) this.button.style.translate = `${(x - 34) * this.scale}px ${(y - 34) * this.scale}px`;

    this.ridge(c, .22, 268, 20, far, 0, 0);
    // The last trees stand before the house
    this.ridge(c, .5, 296, 15, near, this.isHome ? .4 : .62, this.isHome ? Infinity : this.last * .5 + w * .3);
    this.hill(c, ground, (x) => this.groundAt(x + camera));
    if (this.house - camera < w + 90) this.paintHouse(c);
    c.fillStyle = ground;
    c.beginPath();
    for (let n = Math.floor(camera / 9); n < (camera + w) / 9 + 1; n++) {
      const x = n * 9;
      if (Math.abs(x - this.house - 18) < 47 * this.size) continue;
      const size = Math.abs(Math.sin(n * 12.9)) * 4375.5 % 1, y = this.groundAt(x);
      c.moveTo(x - camera - 1.5, y + 2);
      c.lineTo(x - camera + size * 5 - 2, y - 4 - size * 8);
      c.lineTo(x - camera + 1.8, y + 2);
    }
    c.fill();
  }

  ridge(c, speed, base, wave, color, trees, end) {
    const shift = this.camera * speed;
    const height = (x) => base + this.lower + Math.sin((x + shift) / 74) * wave + Math.sin((x + shift) / 31 + 2) * wave * .35;
    this.hill(c, color, height);
    if (!trees) return;
    c.beginPath();
    for (let n = Math.floor(shift / 23) - 1; n < (shift + this.width) / 23 + 1; n++) {
      const random = Math.abs(Math.sin(n * 127.1)) * 43758.5 % 1;
      if (random >= trees || n * 23 > end) continue;
      const x = n * 23 - shift + random * 14, size = 15 + random * 34, y = height(x) + 4;
      for (let q = 0; q < 3; q++) {
        const half = size * (.3 - q * .06);
        c.moveTo(x - half, y - size * q * .28);
        c.lineTo(x, y - size * (.5 + q * .28));
        c.lineTo(x + half, y - size * q * .28);
      }
    }
    c.fill();
  }

  /** A house for somebody who reads: the roof is an open book lying face down, and there are books in the window. */
  paintHouse(c) {
    const cover = "#B98A43", paper = "#F3EAD3", wall = "#C9483E", wallDark = "#A93A33", wood = "#6E2A2A", light = "#FFD27A";
    const shape = (color, d) => { c.fillStyle = color; c.fill(new Path2D(d)); };
    const line = (color, width, d) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(new Path2D(d)); };
    c.save();
    c.translate(this.house + 6 - this.camera, this.floor);
    c.scale(this.size, this.size);
    c.lineCap = c.lineJoin = "round";

    // The chimney. Its smoke is not a part of the picture, because it moves
    shape(wallDark, "M36,-96 H49 V-58 H36 Z");
    shape(paper, "M34,-100 H51 V-94 H34 Z");

    // The roof is an open book lying face down. These are lines along it: straight sides, and one soft bend over the top
    const roof = (deep, reach, back = false) => {
      const points = [];
      for (let i = -40; i <= 40; i++) {
        const d = reach * i / 40, root = Math.hypot(d, 11), steep = .86 * d / root, long = Math.hypot(1, steep);
        points.push(`${(9 + d - steep / long * deep).toFixed(2)},${(-107 + .86 * (root - 11) + deep / long).toFixed(2)}`);
      }
      return (back ? points.reverse() : points).join(" L");
    };
    const band = (color, from, to, reach) => shape(color, `M${roof(from, reach)} L${roof(to, reach, true)} Z`);
    c.save();
    c.clip(new Path2D("M-34,2 V-110 H52 V2 Z"));
    shape(wall, `M-70,2 L${roof(14, 70)} L88,2 Z`);
    shape(wallDark, "M-34,2 V-7 H52 V2 Z");
    // The shadow of the roof on the wall
    band("#0000002b", 14, 27, 66);
    c.restore();
    // The pages. The ribbon comes out between two of them, so the ones above it are drawn after it
    const page = (deep) => line("#CDBF9C", .8, `M${roof(deep, 60.5)}`);
    band(paper, 4, 17, 63);
    page(14.2);
    shape("#D9503F", "M54.5,-68 H60 V-27 L57.2,-30.5 L54.5,-27 Z");
    band(paper, 4, 11.2, 63);
    page(8.2);
    page(11.2);
    band(cover, 0, 6, 68);

    // Under the roof somebody is still awake
    const round = (r, color) => { c.beginPath(); c.arc(9, -68, r, 0, 7); c.fillStyle = color; c.fill(); };
    round(8, paper);
    round(6, light);
    line(paper, 1.3, "M9,-74 V-62 M3,-68 H15");

    // The window, with a shelf behind it
    shape(paper, "M20,-40 H46 V-14 H20 Z");
    shape(light, "M22.5,-37.5 H43.5 V-16.5 H22.5 Z");
    for (const [x, height, color] of [[24, 8, "#7A2F3A"], [27, 10, "#2F5E7A"], [30.2, 7, "#2E5B45"], [36, 9, "#40366F"], [39.2, 7.5, "#8A4B22"]]) {
      shape(color, `M${x},-16.5 V${-16.5 - height} H${x + 2.8} V-16.5 Z`);
    }
    line(paper, 1.6, "M33,-38 V-16 M22,-27.5 H44");
    shape(paper, "M17.5,-14.5 H48.5 V-11 H17.5 Z");

    // The door, and a step before it
    shape(paper, "M-13,1 V-31 A14,14 0 0 1 15,-31 V1 Z");
    shape(wood, DOOR);
    line("#8E3B38", 1, "M-3,-1 V-40 M5,-1 V-40");
    c.beginPath();
    c.arc(8.6, -20, 1.4, 0, 7);
    c.fillStyle = light;
    c.fill();
    shape("#8C8574", "M-18,-1 H20 V4 H-18 Z");

    // The books that didn't fit on the shelf
    for (const [x, y, width, color] of [[-33, -4, 15, "#2F5E7A"], [-31.5, -8, 13, "#F0C26B"], [-32.5, -12, 12, "#40366F"]]) {
      shape(color, `M${x},${y} H${x + width} V${y + 4} H${x} Z`);
      shape(paper, `M${x + width - 1.5},${y + .9} H${x + width} V${y + 3.1} H${x + width - 1.5} Z`);
    }
    c.restore();
  }

  /** The smoke, the walker, and the light that falls out of the door. */
  paintWalker() {
    const c = this.top.getContext("2d");
    c.clearRect(0, 0, this.width, HEIGHT);
    const isHouseSeen = this.house - this.camera < this.width + 90;
    if (isHouseSeen) {
      c.save();
      c.translate(this.house + 6 - this.camera, this.floor);
      c.scale(this.size, this.size);
      this.paintSmoke(c);
      if (this.door > 0) {
        this.glow(c, 1, -14, 92, "255,208,120", .5 * this.door);
        const open = new Path2D();
        open.rect(-11, -44, 24 * this.door, 43.6);
        c.clip(open);
        // A little larger than the door, or a dark line of the wood stays around the light
        c.fillStyle = c.strokeStyle = "#FFE2A0";
        c.lineWidth = 1;
        c.fill(new Path2D(DOOR));
        c.stroke(new Path2D(DOOR));
      }
      c.restore();
    }
    if (this.gone < 1) this.paintPerson(c);
    for (const { x, y, age, turn } of this.hearts) {
      const size = 1.15 * (1 - (1 - limit(age / .22)) ** 3) * (1 + age * .25);
      c.save();
      c.globalAlpha = 1 - smooth((age - .8) / .7);
      c.translate(x - this.camera + Math.sin(age * 4.4 + turn) * 5, y - age * 34);
      c.rotate(Math.sin(age * 4.4 + turn) * .22);
      c.scale(size, size);
      c.fillStyle = "#FF8E86";
      c.fill(new Path2D(HEART));
      c.restore();
    }
  }

  /** The smoke comes out of the chimney in puffs that grow, drift away and fade. */
  paintSmoke(c) {
    const count = this.isNarrow ? 4 : 6, rise = this.isNarrow ? 24 : 50;
    c.fillStyle = "#F3EAD3";
    for (let i = 0; i < count; i++) {
      const age = (this.time / 7 + i / count) % 1;
      c.globalAlpha = .5 * smooth(age * 6) * (1 - age) ** 1.3;
      c.beginPath();
      c.arc(42.5 + age * age * 15 + Math.sin(age * 7 + i * 2) * 3 * age, -102 - age * rise, 2.6 + age * (this.isNarrow ? 5 : 8.5), 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  paintPerson(c) {
    const step = Math.sin(this.stride * 7) * this.pace, bob = Math.abs(step) * 1.6;
    const jump = Math.sin(limit(this.hop) * Math.PI) * 9;
    c.save();
    c.globalAlpha = 1 - this.gone;
    c.translate(this.x - this.camera, this.groundAt(this.x) + 1 - jump);
    c.scale(this.facing, 1);
    this.glow(c, 19, -22, LANTERN, "255,200,95", .75);
    c.lineCap = "round";
    const line = (color, thick, ...p) => {
      c.strokeStyle = color;
      c.lineWidth = thick;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(p[2], p[3]);
      c.stroke();
    };
    line(DARK, 3.4, 0, -16 - bob, step * 7, 0);
    line(DARK, 3.4, 0, -16 - bob, -step * 7, 0);
    c.fillStyle = COAT;
    c.beginPath();
    c.moveTo(-1, -43 - bob);
    c.quadraticCurveTo(-13, -24, -12 - step, -9 - bob);
    c.lineTo(9 - step, -9 - bob);
    c.quadraticCurveTo(8, -30, 3, -43 - bob);
    c.fill();
    c.fillStyle = "#F0D9BC";
    c.beginPath();
    c.arc(1.5, -46 - bob, 5.4, 0, 7);
    c.fill();
    c.fillStyle = COAT;
    c.beginPath();
    c.moveTo(6, -50 - bob);
    c.quadraticCurveTo(-1, -63 - bob, -9, -58 - bob);
    c.quadraticCurveTo(-5, -50 - bob, -5, -43 - bob);
    c.fill();
    line(COAT, 3, 2, -34 - bob, 17, -31 - bob);
    line(DARK, 1.2, 18, -32 - bob, 19, -27);
    c.fillStyle = "#FFE09A";
    c.fillRect(15.5, -27, 7, 9);
    c.strokeRect(15.5, -27, 7, 9);
    c.restore();
  }

  glow(c, x, y, radius, color, strength) {
    const light = c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgba(${color},${strength})`);
    light.addColorStop(.35, `rgba(${color},${strength * .32})`);
    light.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = light;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  /** The place in the picture that is under the pointer. */
  placeOf(event) {
    const box = this.box.getBoundingClientRect();
    return [(event.clientX - box.left) / this.scale + this.camera, (event.clientY - box.top) / this.scale];
  }

  isWalkerAt([x, y]) {
    const ground = this.groundAt(this.x);
    return this.gone < .5 && Math.abs(x - this.x - this.facing * 4) < 20 && y > ground - 68 && y < ground + 8;
  }

  /** Hearts for the walker. */
  pet() {
    this.hop = this.hop > 0 ? this.hop : .001;
    this.hearts.push({ x: this.x + this.facing * 2, y: this.groundAt(this.x) - 66, age: 0, turn: this.hearts.length * 2.1 });
    this.wake();
  }

  /** Walks to x. The path ends inside the house, and tapping outside brings the walker back out. */
  walk(x, speed = 56) {
    this.target = limit(x, 12, this.doorway);
    this.isEntering = this.target > this.house - 40 * this.size;
    if (this.isEntering) this.target = this.doorway;
    this.speed = speed;
    if (this.isStill()) return this.arrive(this.target, this.isEntering);
    this.wake();
  }

  /** All the way home, without stopping. It takes about as long on a small screen as on a large one. */
  walkHome() {
    this.walk(this.doorway, limit((this.doorway - this.rest) / 13, 56, 92));
  }

  stop() {
    if (this.gone > 0) return;
    this.target = this.x;
    this.isEntering = false;
    this.wake();
  }

  /** Puts the walker there right away, without walking. */
  arrive(x, isInside = false) {
    Object.assign(this, { x, target: x, isEntering: isInside, pace: 0, door: +isInside, gone: +isInside, facing: 1, isWalking: false });
    this.follow();
    this.paintLand();
    this.paintWalker();
    this.turnMoon(1);
    this.onStep?.(this);
  }

  /** Moves everything forward by some seconds. */
  step(seconds) {
    this.time += seconds;
    const way = this.target === null ? 0 : this.target - this.x, isThere = Math.abs(way) < .6;
    // When they come out, they wait for the door first
    const isOut = this.isEntering || this.gone <= .5;
    // Bring their legs together when they stop
    this.pace += ((isThere || !isOut ? 0 : 1) - this.pace) * Math.min(1, seconds * 9);
    if (!isThere && isOut) {
      this.facing = Math.sign(way);
      this.x += Math.sign(way) * Math.min(Math.abs(way), this.speed * seconds);
      this.stride += seconds * Math.min(this.speed, 60) / 26;
      const camera = this.camera;
      this.follow();
      if (camera !== this.camera) this.paintLand();
    }
    const isNear = Math.abs(this.x - this.doorway) < 46;
    this.door = limit(this.door + seconds * (isNear && (this.isEntering || this.gone > 0 || !isThere) ? 2.6 : this.gone >= 1 ? 0 : -2));
    this.gone = limit(this.gone + seconds * (this.isEntering && isThere ? 2.2 : -2.6));
    if (this.hop > 0) this.hop = this.hop + seconds / .38 >= 1 ? 0 : this.hop + seconds / .38;
    for (const heart of this.hearts) heart.age += seconds;
    this.hearts = this.hearts.filter((it) => it.age < 1.5);
    this.isWalking = !isThere;
    this.turnMoon(seconds);
    this.isBusy = !isThere || this.isTurning || this.pace > .02 || this.hop > 0 || this.hearts.length > 0 ||
      (this.door > 0 && this.door < 1) || (this.gone > 0 && this.gone < 1);
    this.onStep?.(this);
  }

  /** Only draws when the picture is on the screen and something moves. */
  wake() {
    if (this.running || !this.isSeen || !this.isAwake) return;
    this.running = true;
    let last = 0, drawn = 0;
    const frame = (now) => {
      const seconds = last ? Math.min((now - last) / 1000, .05) : 0;
      last = now;
      // With animations off, a heart still appears, but it doesn't move
      this.step(seconds);
      // Smoke doesn't need every frame
      if (this.isBusy || now - drawn > 45) { this.paintWalker(); drawn = now; }
      const smokes = !this.isStill() && this.house - this.camera < this.width + 90;
      this.running = this.isSeen && this.isAwake && (this.isBusy || smokes);
      if (this.running) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
