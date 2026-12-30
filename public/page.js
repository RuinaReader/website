"use strict";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const isStill = () => still.matches;

/** Saved in the browser, if it allows that. None of it is sent anywhere. */
const memory = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* Then it forgets */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* Nothing was saved */ } }
};

// ---- Colors ----

const toHsl = (color) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const most = Math.max(r, g, b), least = Math.min(r, g, b), d = most - least, l = (most + least) / 2;
  const h = !d ? 0 : most === r ? ((g - b) / d + 6) % 6 : most === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
};
const toHex = (h, s, l) => "#" + [0, 8, 4].map((n) => {
  const k = (n + h / 30) % 12;
  return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
}).join("");

/** The night sky's colors. Midnight uses the same ones as the app, the others are mixed from the icon's colors. */
function nightOf(icon) {
  const paper = icon.mark.find((it) => it[1] !== "none")[1], golds = icon.mark.filter((it) => it[2] === "none");
  // The side of the corner and its front come before the three parts of the star
  const side = golds.at(-5)[1], gold = golds.at(-4)[1];
  if (icon.id === "midnight") return {
    sky: ["#142145", "#1A2C56", "#213A67", "#2B4B78", "#3A6089"], far: "#1F3E63", near: "#15294B", ground: "#0B1733",
    moon: "#F0E8CD", spot: "#DDD3B4", star: "#E8E6DA", ink: "#E9E2D3", onGround: "#E9E2D3", gold: "#C39A54", side: "#685336"
  };
  const [h, s, l] = toHsl(icon.bg);
  if (l > .5) {
    const ground = toHex(h, s * .45, .17);
    return {
      sky: [0, 1, 2, 3, 4].map((i) => toHex(h, s, l + (.96 - l) * i / 5)), far: toHex(h, s * .7, l * .74), near: toHex(h, s * .6, l * .5),
      ground, moon: "#FFFAEB", spot: toHex(h, s, l * .94), star: null, ink: "#26221B", onGround: "#F1EADB", gold, side
    };
  }
  return {
    sky: [0, 1, 2, 3, 4].map((i) => toHex(h, s * (1 - i * .05), l * .88 + i * .055)), far: toHex(h, s, l * .92 + .03), near: toHex(h, s, l * .66),
    ground: toHex(h, s, l * .4), moon: "#F0E8CD", spot: "#DDD3B4", star: "#E8E6DA",
    ink: ICONS.indexOf(icon) < 10 ? paper : "#F6EFE2", onGround: "#F1EADB", gold, side
  };
}

// ---- The banner: a ribbon slides out of the book, the name gets written on it, and it keeps swaying (RuinaBanner in the app) ----

const SVG = "http://www.w3.org/2000/svg";
function svgPath([index, fill, stroke, width], more = {}) {
  const path = document.createElementNS(SVG, "path");
  for (const [key, value] of Object.entries({ d: PATHS[index], fill, stroke, "stroke-width": width, ...more })) path.setAttribute(key, value);
  return path;
}

const banner = {
  canvas: document.querySelector("h1 canvas"),
  // The part of the drawing that is shown, and the ribbon when it is straight
  LEFT: 13, TOP: 19, WIDTH: 253, HEIGHT: 74,
  RIBBON: { left: 60, top: 36, width: 206, height: 43 },
  time: 0,
  drawnHeight: (x) => 2.88 * Math.sin((x - 88.4) * Math.PI / 75),

  /** How far the ribbon is from a straight line. At the book it is held, and it swings more while it comes out. */
  height(x) {
    const free = smooth((x - 78) / 70), strength = 1.35 * (1 + .9 * (1 - smooth((this.time - .25) / 1.98)));
    const turn = this.time % 6 / 6 * 2 * Math.PI + 1;
    return this.drawnHeight(x) * (1 - free * 1.35) + free * strength * 2.88 * Math.sin((x - 88.4) * Math.PI / 75 - turn);
  },

  color(icon) {
    // The outline of the drawing has the color of what is behind it
    const behind = nightOf(icon).sky[1], outlined = (color) => color === icon.bg ? behind : color;
    // What was drawn on the wave, as it is on a straight ribbon
    const straight = (d) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${x},${(y - this.drawnHeight(+x)).toFixed(3)}`);
    const shape = (d, [, fill, stroke, width]) => ({ path: new Path2D(d), fill, stroke, width });
    this.cloth = icon.ribbon.map((it) => shape(straight(PATHS[it[0]]), it));
    // Every stroke of the letters is a line of its own, in the order in which a hand writes them
    this.letters = icon.letters.map((layer) => {
      const strokes = PATHS[layer[0]].split(/(?=M)/).map(straight);
      return this.inTurn([0, 1, 2, 3, 4, 6, 5, 7, 8].map((i) => strokes[i]), layer);
    });
    this.outline = icon.outline.map((it) => shape(PATHS[it[0]], [0, outlined(it[1]), outlined(it[2]), it[3]]));
    this.mark = icon.mark.filter((it) => it[3] !== 1.35).map((it) => shape(PATHS[it[0]], it));
    this.curls = this.inTurn(icon.mark.filter((it) => it[3] === 1.35).map((it) => PATHS[it[0]]), icon.mark.find((it) => it[3] === 1.35));
    this.measure();
  },

  /** Every stroke has the same speed. The next one starts just before the last one ends. */
  inTurn(lines, [, , color, width]) {
    let at = 0;
    const strokes = lines.map((d) => {
      const length = svgPath([0, "", "", 0], { d }).getTotalLength(), stroke = { path: new Path2D(d), length, color, width, from: at, to: at + length };
      at += length * .86;
      return stroke;
    });
    const end = strokes.at(-1).to;
    for (const stroke of strokes) { stroke.from /= end; stroke.to /= end; }
    return strokes;
  },

  measure() {
    const width = this.canvas.clientWidth;
    if (!width || !this.cloth) return;
    this.dots = width * Math.min(devicePixelRatio || 1, 2) / this.WIDTH;
    this.canvas.width = Math.round(this.WIDTH * this.dots);
    this.canvas.height = Math.round(this.HEIGHT * this.dots);
    const { left, top, width: w, height: h } = this.RIBBON;
    // Paint the ribbon flat with the name on it, then bend both together
    this.flat = this.picture(w, h, left, top);
    this.book = this.picture(this.WIDTH, this.HEIGHT, this.LEFT, this.TOP);
    for (const it of [...this.outline, ...this.mark]) this.put(this.book.c, it);
    this.isWritten = false;
    this.write();
    this.draw();
  },

  picture(width, height, left, top) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * this.dots);
    canvas.height = Math.ceil(height * this.dots);
    const c = canvas.getContext("2d");
    c.setTransform(this.dots, 0, 0, this.dots, -left * this.dots, -top * this.dots);
    return { canvas, c };
  },

  put(c, { path, fill, stroke, width }) {
    c.lineCap = c.lineJoin = "round";
    if (fill !== "none") { c.fillStyle = fill; c.fill(path); }
    if (stroke !== "none") { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(path); }
  },

  stroke(c, { path, length, color, width, from, to }, pen) {
    const part = limit((pen - from) / (to - from));
    if (!part) return;
    c.strokeStyle = color;
    // Like a real pen: thin at the start of a stroke, then thicker
    c.lineWidth = width * (.35 + .65 * Math.min(1, part * 5));
    c.setLineDash(part >= 1 ? [] : [length * part, 999]);
    c.stroke(path);
    c.setLineDash([]);
  },

  /** On the flat ribbon, once it is out of the book. */
  write() {
    const writing = limit((this.time - 1.15) / 1.6), { c } = this.flat, { left, top, width, height } = this.RIBBON;
    this.pen = writing * .55 + smooth(writing) * .45;
    this.isWritten = this.pen >= 1;
    c.clearRect(left, top, width, height);
    for (const it of this.cloth) this.put(c, it);
    c.lineCap = "square";
    c.lineJoin = "miter";
    for (const layer of this.letters) for (const it of layer) this.stroke(c, it, this.pen);
  },

  draw() {
    if (!this.flat) return;
    if (!this.isWritten) this.write();
    const c = this.canvas.getContext("2d"), { dots } = this, { left, top, width, height } = this.RIBBON;
    const open = limit((this.time - .25) / 1.12), shift = -200 * (1 - (smooth(open) * .35 + (1 - (1 - open) ** 4) * .65));
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.save();
    c.beginPath();
    c.rect((72 - this.LEFT) * dots, 0, this.canvas.width, this.canvas.height);
    c.clip();
    // In narrow strips, each of them as steep as the ribbon is there
    const count = 52, step = width / count;
    for (let i = 0; i < count; i++) {
      const x = left + i * step + shift, y = this.height(x), steep = (this.height(x + step) - y) / step;
      if (x + step < 72) continue;
      const more = i < count - 1 ? .35 : 0;
      c.setTransform(1, steep, 0, 1, (x - this.LEFT) * dots, (y + top - this.TOP) * dots);
      c.drawImage(this.flat.canvas, i * step * dots, 0, (step + more) * dots, height * dots, 0, 0, (step + more) * dots, height * dots);
    }
    // The light comes from above, so the ribbon and its letters get a little darker where it slopes down
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "source-atop";
    const shade = c.createLinearGradient((72 - this.LEFT) * dots, 0, (266 - this.LEFT) * dots, 0);
    for (let i = 0; i <= 16; i++) {
      const x = 72 + 194 * i / 16, steep = (this.height(x + 1) - this.height(x - 1)) / 2;
      shade.addColorStop(i / 16, steep > 0 ? `rgba(20,14,30,${limit(steep * 1.15, 0, .3)})` : `rgba(255,246,220,${limit(-steep * .5, 0, .12)})`);
    }
    c.fillStyle = shade;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.restore();
    c.drawImage(this.book.canvas, 0, 0);
    c.setTransform(dots, 0, 0, dots, -this.LEFT * dots, -this.TOP * dots);
    c.lineCap = c.lineJoin = "round";
    for (const it of this.curls) this.stroke(c, it, this.pen);
  },

  restart() {
    this.time = 0;
    this.isWritten = false;
    this.draw();
  },

  start() {
    if (isStill()) {
      this.time = 1000;
      this.isWritten = false;
      return this.draw();
    }
    this.isStarted = true;
    this.wake();
  },

  wake() {
    if (this.isMoving || !this.isStarted || !this.isSeen) return;
    this.isMoving = true;
    let last = 0, drawn = 0;
    const frame = (now) => {
      this.isMoving = this.isSeen;
      if (!this.isSeen) return;
      this.time += last ? Math.min((now - last) / 1000, .05) : 0;
      last = now;
      // The slow swaying doesn't need every frame
      if (!this.isWritten || now - drawn > 30) { this.draw(); drawn = now; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
};
new IntersectionObserver(([it]) => { banner.isSeen = it.isIntersecting; banner.wake(); }).observe(banner.canvas);
addEventListener("resize", () => { if (banner.shown !== innerWidth) { banner.shown = innerWidth; banner.measure(); } });

// ---- The two pictures ----

/** The story continues as they walk. Each line stays until the next one starts. */
const lines = [...document.querySelectorAll(".evening .story span")], sentences = [...document.querySelectorAll(".evening .story")];
function tell({ x, rest, doorway, gone }) {
  const way = (x - rest) / (doorway - rest);
  const told = gone > .5 ? 7 : way > .74 ? 6 : way > .46 ? 5 : way > .16 ? 4 : x > rest * .78 ? 3 : x > rest * .36 ? 2 : 1;
  if (x > rest - 1) hint.classList.add("told");
  if (told === tell.last) return;
  tell.last = told;
  lines.forEach((line, i) => line.classList.toggle("told", i < told));
  sentences.forEach((sentence, i) => sentence.classList.toggle("now", i === (told < 4 ? 0 : told < 7 ? 1 : 2)));
}

const hint = document.querySelector(".hint");
const moon = document.createElement("button");
moon.type = "button";
moon.className = "moon-button";
moon.disabled = true;
moon.setAttribute("aria-label", "Continue the walk");
document.querySelector(".evening .stories").before(moon);
const evening = new Night(document.querySelector(".evening .picture"), { isStill, onStep: tell, button: moon });
const home = new Night(document.querySelector(".home .picture"), { isStill, isHome: true });
for (const night of [evening, home]) night.measure();

function choose(icon) {
  const colors = nightOf(icon), style = document.documentElement.style;
  for (const name of ["ground", "ink", "gold", "side"]) style.setProperty(`--${name}`, colors[name]);
  style.setProperty("--on-ground", colors.onGround);
  style.setProperty("--sky", colors.sky[0]);
  document.querySelector("meta[name=theme-color]").content = colors.sky[0];
  evening.colored(colors);
  home.colored(colors);
  banner.color(icon);
  for (const button of document.querySelectorAll(".icons button")) button.setAttribute("aria-pressed", button.dataset.icon === icon.id);
}

const names = { harbour: "Harbor" };
for (const icon of ICONS) {
  const button = document.createElement("button"), svg = document.createElementNS(SVG, "svg"), g = document.createElementNS(SVG, "g");
  svg.setAttribute("viewBox", "0 0 72 72");
  svg.setAttribute("aria-hidden", "true");
  g.setAttribute("transform", "translate(-5.04 -4.64) scale(.76)");
  g.append(...icon.mark.map((it) => svgPath(it, { "stroke-linecap": "round" })));
  svg.append(g);
  svg.style.background = icon.bg;
  button.append(svg);
  button.type = "button";
  button.title = names[icon.id] ?? icon.name;
  button.setAttribute("aria-label", button.title);
  button.dataset.icon = icon.id;
  button.addEventListener("click", () => { choose(icon); memory.set("ruina-color", icon.id); });
  const item = document.createElement("li");
  item.append(button);
  document.querySelector(".icons").append(item);
}
const asked = new URLSearchParams(location.search);
choose(ICONS.find((it) => it.id === (asked.get("color") ?? memory.get("ruina-color"))) ?? ICONS[0]);

// ---- What happens when ----

function begin() {
  banner.start();
  evening.walk(evening.rest, 48);
}

for (const night of [evening, home]) {
  const place = night.box.parentElement, isOther = (event) => event.target.closest("a, button");
  // Tap the walker to pet them. Tap ahead of them and they walk all the way home. Tap behind them and they walk back there
  place.addEventListener("click", (event) => {
    if (isOther(event)) return;
    const at = night.placeOf(event);
    if (night.isWalkerAt(at)) return night.pet();
    if (night === home) return;
    hint.classList.add("used");
    if (at[0] > night.x) night.walkHome(); else night.walk(at[0], 64);
  });
  place.addEventListener("pointermove", (event) => {
    place.style.cursor = !isOther(event) && night.isWalkerAt(night.placeOf(event)) ? "pointer" : "";
  });
}
moon.addEventListener("click", () => {
  hint.classList.add("used");
  if (evening.isWalking) evening.stop(); else evening.walkHome();
});

/** The last picture: the walker gets home when you scroll down to it. */
const arrival = new IntersectionObserver(([it]) => {
  if (!it.isIntersecting) return;
  arrival.disconnect();
  // If the walker already got home at the top of the page, they are inside here too
  if (evening.gone > .5) home.arrive(home.doorway, true); else home.walk(home.doorway, 46);
  home.wake();
}, { threshold: .55 });
function waitForArrival() {
  // Start walking as soon as the last picture comes into view
  home.arrive(Math.max(home.first - 20, home.house - 245));
  arrival.observe(home.box);
}
waitForArrival();

const curtain = document.getElementById("opening");
let hasShelf = false;
/** Draws the books one by one when the browser has time, so they don't slow down the intro. */
function fillShelf() {
  removeEventListener("scroll", fillShelf);
  if (hasShelf) return;
  hasShelf = true;
  document.fonts.load("40px Garamond").finally(() => setUpShelf(isStill));
}
function open() {
  curtain.hidden = false;
  evening.isAwake = false;
  return Opening.play(curtain, ICONS[0], "#2A4384", {
    leaving() {
      memory.set("ruina-opening", "seen");
      // This takes away the dark background, so that the page shows between the pieces
      document.documentElement.classList.remove("opening");
      evening.isAwake = true;
      begin();
    },
    over() { curtain.hidden = true; }
  });
}
if (document.documentElement.classList.contains("opening")) {
  // Load everything else first, so nothing slows the intro down
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const scene = open();
    // For looking at a single moment of the intro
    if (asked.has("at")) { scene.stop(); scene.draw(+asked.get("at")); }
  }));
} else {
  curtain.hidden = true;
  begin();
}
// The shelf is further down, so it can wait until the name is written or somebody scrolls
addEventListener("scroll", fillShelf, { passive: true });
setTimeout(fillShelf, document.documentElement.classList.contains("opening") ? 7500 : 3200);
document.getElementById("again").addEventListener("click", () => {
  scrollTo({ top: 0, behavior: "instant" });
  // As if it were the first visit again, until the intro has been seen
  memory.remove("ruina-opening");
  banner.isStarted = false;
  banner.restart();
  hint.classList.remove("told", "used");
  evening.arrive(START);
  waitForArrival();
  open();
});
