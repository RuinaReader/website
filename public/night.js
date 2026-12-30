// The picture book with which the app starts: somebody walks through the night with a lantern, to a house where the
// light is on. It is StoryPlates of the app, made as wide as the window. All places are in a picture that is 428 high.
"use strict";

const HEIGHT = 428, GROUND = 330, WAVE = 9, LANTERN = 74;
const DARK = "#081126";
// How large the house is for one unit of its drawing: whoever lives there has to fit through the door
const HOUSE = 1.42, DOOR = "M-10,0 V-31 A11,11 0 0 1 12,-31 V0 Z";

const noise = (i, seed) => Math.abs(Math.sin(i * seed + 4.7) * 43758.5) % 1;

class Night {
  /** @param house whether this is the last picture, with the house. */
  constructor(box, { camera = 0, stars = 46, house = false } = {}) {
    this.box = box;
    this.camera = camera;
    this.stars = stars;
    this.isLast = house;
    this.land = box.appendChild(document.createElement("canvas"));
    this.top = box.appendChild(document.createElement("canvas"));
    this.texts = [...box.parentElement.querySelectorAll("h1 svg, p, a")];
    this.x = -30;
    this.target = null;
    this.stride = 0;
    this.pace = 0;
    this.facing = 1;
    this.door = 0;
    this.gone = 0;
    new ResizeObserver(() => this.measure()).observe(box);
  }

  measure() {
    const { clientWidth: width, clientHeight: height } = this.box;
    if (!width || (width === this.shownWidth && height === this.shownHeight)) return;
    this.shownWidth = width;
    this.shownHeight = height;
    const dots = Math.min(devicePixelRatio || 1, 2);
    this.scale = height / HEIGHT;
    this.width = width / this.scale;
    for (const canvas of [this.land, this.top]) {
      canvas.width = width * dots;
      canvas.height = height * dots;
      canvas.getContext("2d").setTransform(this.scale * dots, 0, 0, this.scale * dots, 0, 0);
    }
    this.house = this.isLast ? Math.max(this.width * .64, this.width - 270) : null;
    this.paint();
  }

  /** Whether there is something to read at this place: no star may look like a full stop. */
  isCovered(x, y) {
    const box = this.box.getBoundingClientRect();
    return this.texts.some((text) => {
      const { left, top, right, bottom } = text.getBoundingClientRect();
      const px = x * this.scale + box.left, py = y * this.scale + box.top;
      return px > left - 14 && px < right + 14 && py > top - 14 && py < bottom + 14;
    });
  }

  colored(colors) {
    this.colors = colors;
    this.paint();
  }

  /** How high the ground is. Before the house it rises to its door. */
  groundAt(x) {
    const at = x + this.camera;
    const ground = GROUND + Math.sin(at / 74) * WAVE + Math.sin(at / 31 + 2) * WAVE * .35;
    if (this.house === null) return ground;
    const up = Math.min(1, Math.max(0, (x - this.house + 172) / 90)) * Math.min(1, Math.max(0, (this.house + 236 - x) / 110));
    return ground + (292 - ground) * up * up * (3 - 2 * up);
  }

  paint() {
    if (!this.colors || !this.width) return;
    const c = this.land.getContext("2d"), { sky, far, near, ground, moon, spot, star } = this.colors, w = this.width;
    c.clearRect(0, 0, w, HEIGHT);
    const hill = (color, height) => {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-6, HEIGHT + 6);
      for (let x = -6; x <= w + 6; x += 5) c.lineTo(x, height(x));
      c.lineTo(w + 6, HEIGHT + 6);
      c.fill();
    };
    // The last picture comes out of the ground of the page above it
    if (this.isLast) {
      c.fillStyle = ground;
      c.fillRect(0, 0, w, HEIGHT);
    }
    sky.forEach((color, i) => hill(color, (x) => i || this.isLast ? (this.isLast ? 14 : 30) + i * 52 + Math.sin(x / 60 + i * 2) * 9 : 0));
    const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (star) for (let i = 0; i < this.stars * Math.max(1, w / 300); i++) {
      const x = noise(i, 12.9898) * w, y = 32 + noise(i, 78.233) * 175;
      if (!this.isCovered(x, y)) dot(x, y, i % 7 ? .9 : 1.7, star);
    }
    const moonX = this.isLast ? w * (w > 420 ? .115 : .2) : w > 420 ? w * .79 : w * .77, moonY = this.isLast ? w > 420 ? 108 : 176 : w > 420 ? 118 : 232;
    dot(moonX, moonY, 50, sky[1] );
    dot(moonX, moonY, 50, moon + "21");
    dot(moonX, moonY, 34, moon);
    dot(moonX - 10, moonY - 9, 6, spot);
    dot(moonX + 9, moonY + 8, 8, spot);
    dot(moonX + 6, moonY - 15, 3.4, spot);

    this.ridge(c, hill, .22, 268, 20, far, 0);
    this.ridge(c, hill, .5, 296, 15, near, this.isLast ? .4 : .62);
    hill(ground, (x) => this.groundAt(x));
    if (this.isLast) this.paintHouse(c);
    c.fillStyle = ground;
    for (let n = 0; n < w / 9 + 1; n++) {
      const x = n * 9;
      if (this.isLast && Math.abs(x - this.house - 18) < 66) continue;
      const size = Math.abs(Math.sin(n * 12.9)) * 4375.5 % 1, y = this.groundAt(x);
      c.beginPath();
      c.moveTo(x - 1.5, y + 2);
      c.lineTo(x + size * 5 - 2, y - 4 - size * 8);
      c.lineTo(x + 1.8, y + 2);
      c.fill();
    }
    this.paintWalker();
  }

  ridge(c, hill, speed, base, wave, color, trees) {
    const shift = this.camera * speed;
    const height = (x) => base + Math.sin((x + shift) / 74) * wave + Math.sin((x + shift) / 31 + 2) * wave * .35;
    hill(color, height);
    if (trees) for (let n = Math.floor(shift / 23) - 1; n < (shift + this.width) / 23 + 1; n++) {
      const random = Math.abs(Math.sin(n * 127.1)) * 43758.5 % 1;
      if (random >= trees) continue;
      const x = n * 23 - shift + random * 14, size = 15 + random * 34, y = height(x) + 4;
      for (let q = 0; q < 3; q++) {
        const half = size * (.3 - q * .06);
        c.beginPath();
        c.moveTo(x - half, y - size * q * .28);
        c.lineTo(x, y - size * (.5 + q * .28));
        c.lineTo(x + half, y - size * q * .28);
        c.fill();
      }
    }
  }

  /** A house for somebody who reads: the roof is an open book lying face down, and there are books in the window. */
  paintHouse(c) {
    const cover = "#B98A43", coverDark = "#8A6430", paper = "#F3EAD3", wall = "#C9483E", wallDark = "#A93A33", wood = "#6E2A2A", light = "#FFD27A";
    const shape = (color, d) => { c.fillStyle = color; c.fill(new Path2D(d)); };
    const line = (color, width, d) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(new Path2D(d)); };
    c.save();
    c.translate(this.house + 6, 292);
    c.scale(HOUSE, HOUSE);
    c.lineCap = c.lineJoin = "round";

    // The chimney, and its smoke
    shape(wallDark, "M36,-96 H49 V-58 H36 Z");
    shape(paper, "M34,-100 H51 V-94 H34 Z");
    for (const [x, y, r, strength] of [[43, -108, 4, .5], [48, -118, 6, .36], [44, -131, 8, .24], [53, -145, 10, .14]].slice(0, this.width > 420 ? 4 : 2)) {
      c.globalAlpha = strength;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fillStyle = paper;
      c.fill();
    }
    c.globalAlpha = 1;

    shape(wall, "M-34,2 V-56 L9,-93 L52,-56 V2 Z");
    shape(wallDark, "M-34,2 V-7 H52 V2 Z");
    // The shadow of the roof on the wall
    shape("#0000002b", "M-34,-56 L9,-93 L52,-56 V-43 C40,-52 24,-68 9,-79 C-6,-68 -22,-52 -34,-43 Z");

    // The roof: pages, with the cover over them, and a ribbon to find the place again
    shape(paper, "M9,-88 C-8,-80 -25,-62 -47,-46 L-52,-53 C-32,-68 -10,-92 9,-101 C28,-92 50,-68 70,-53 L65,-46 C43,-62 26,-80 9,-88 Z");
    line("#CDBF9C", .9, "M9,-91.5 C-8,-83 -26,-65 -48.5,-48.5 M9,-95 C-9,-86 -28,-67.5 -50,-51 M9,-91.5 C26,-83 44,-65 66.5,-48.5 M9,-95 C27,-86 46,-67.5 68,-51");
    shape(cover, "M9,-98 C-10,-89 -32,-65 -52,-50 L-57,-55 C-37,-70 -12,-99 9,-108 C30,-99 55,-70 75,-55 L70,-50 C50,-65 28,-89 9,-98 Z");
    shape(coverDark, "M1,-103 C5,-108.5 13,-108.5 17,-103 L15,-96 C12,-99 6,-99 3,-96 Z");
    shape("#D9503F", "M56,-55 L61.5,-50.5 V-26 L58.7,-29.5 L56,-26 Z");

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

    // What didn't fit on the shelf
    for (const [x, y, width, color] of [[-33, -4, 15, "#2F5E7A"], [-31.5, -8, 13, "#F0C26B"], [-32.5, -12, 12, "#40366F"]]) {
      shape(color, `M${x},${y} H${x + width} V${y + 4} H${x} Z`);
      shape(paper, `M${x + width - 1.5},${y + .9} H${x + width} V${y + 3.1} H${x + width - 1.5} Z`);
    }
    c.restore();
  }

  /** The walker, and the light that falls out of the door. */
  paintWalker() {
    const c = this.top.getContext("2d");
    c.clearRect(0, 0, this.width, HEIGHT);
    if (this.door > 0) {
      c.save();
      c.translate(this.house + 6, 292);
      c.scale(HOUSE, HOUSE);
      this.glow(c, 1, -14, 92, "255,208,120", .5 * this.door);
      const open = new Path2D();
      open.rect(-10, -44, 22 * this.door, 43);
      c.clip(open);
      c.fillStyle = "#FFE2A0";
      c.fill(new Path2D(DOOR));
      c.restore();
    }
    if (this.gone >= 1) return;
    c.globalAlpha = 1 - this.gone;
    const y = this.groundAt(this.x) + 1, step = Math.sin(this.stride * 7) * this.pace, bob = Math.abs(step) * 1.6;
    c.save();
    c.translate(this.x, y);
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
    c.fillStyle = "#D9503F";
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
    c.fillStyle = "#D9503F";
    c.beginPath();
    c.moveTo(6, -50 - bob);
    c.quadraticCurveTo(-1, -63 - bob, -9, -58 - bob);
    c.quadraticCurveTo(-5, -50 - bob, -5, -43 - bob);
    c.fill();
    line("#D9503F", 3, 2, -34 - bob, 17, -31 - bob);
    line(DARK, 1.2, 18, -32 - bob, 19, -27);
    c.fillStyle = "#FFE09A";
    c.fillRect(15.5, -27, 7, 9);
    c.strokeRect(15.5, -27, 7, 9);
    c.restore();
    c.globalAlpha = 1;
  }

  glow(c, x, y, radius, color, strength) {
    const light = c.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgba(${color},${strength})`);
    light.addColorStop(.35, `rgba(${color},${strength * .32})`);
    light.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = light;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  /** Walks to a place. In the last picture the way ends behind the door. */
  walk(x, { speed = 34, enter = false } = {}) {
    this.target = x;
    this.speed = speed;
    this.enter = enter;
    if (this.running) return;
    this.running = true;
    let last = 0;
    const frame = (now) => {
      const seconds = last ? Math.min((now - last) / 1000, .05) : 0;
      last = now;
      const way = this.target - this.x, isThere = Math.abs(way) < .6;
      // The legs come together when it stops
      this.pace += ((isThere ? 0 : 1) - this.pace) * Math.min(1, seconds * 9);
      if (!isThere) {
        this.facing = Math.sign(way);
        this.x += Math.sign(way) * Math.min(Math.abs(way), this.speed * seconds);
        this.stride += seconds * this.speed / 26;
      }
      if (this.enter && Math.abs(way) < 46) this.door = Math.min(1, this.door + seconds * 2.6);
      if (this.enter && isThere) this.gone = Math.min(1, this.gone + seconds * 2.2);
      this.paintWalker();
      this.running = !isThere || this.pace > .02 || (this.enter && this.gone < 1);
      if (this.running) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  /** For somebody who doesn't want things to move: everything has already happened. */
  arrive(x, { enter = false } = {}) {
    this.x = x;
    this.pace = 0;
    if (enter) this.door = this.gone = 1;
    this.paintWalker();
  }
}
