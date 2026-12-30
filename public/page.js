"use strict";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const isStill = () => still.matches;

/** What the browser keeps, if it wants to. Nothing of it is sent anywhere. */
const memory = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* Then it forgets */ } }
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

/** The colors of the night. Those of Midnight are the ones in the app, the others are made from the icon. */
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

// ---- The banner: a ribbon slides out of the book, the name is written on it, and it goes on swaying. RuinaBanner in the app ----

const SVG = "http://www.w3.org/2000/svg";
function svgPath([index, fill, stroke, width], more = {}) {
  const path = document.createElementNS(SVG, "path");
  for (const [key, value] of Object.entries({ d: PATHS[index], fill, stroke, "stroke-width": width, ...more })) path.setAttribute(key, value);
  return path;
}

const banner = {
  svg: document.querySelector("h1 svg"),
  time: 0,
  isMoving: false,
  drawnHeight: (x) => 2.88 * Math.sin((x - 88.4) * Math.PI / 75),
  soft: (v) => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v)),

  height(x) {
    const free = this.soft((x - 78) / 70), strength = 1.35 * (1 + .9 * (1 - this.soft((this.time - .25) / 1.98)));
    const turn = this.time % 6 / 6 * 2 * Math.PI + 1;
    return this.drawnHeight(x) * (1 - free * 1.35) + free * strength * 2.88 * Math.sin((x - 88.4) * Math.PI / 75 - turn);
  },

  color(icon) {
    const group = (...children) => {
      const g = document.createElementNS(SVG, "g");
      g.append(...children);
      return g;
    };
    // The outline of the drawing has the color of what is behind it
    const behind = nightOf(icon).sky[1], outlined = (color) => color === icon.bg ? behind : color;
    // Every stroke of the letters is a line of its own, in the order in which a hand writes them
    this.letters = icon.letters.map((layer) => {
      const strokes = PATHS[layer[0]].split(/(?=M)/).map((d) => svgPath(layer, { d, "stroke-linecap": "square", "stroke-linejoin": "miter" }));
      return this.inTurn([0, 1, 2, 3, 4, 6, 5, 7, 8].map((i) => strokes[i]), layer[3]);
    });
    const ribbon = icon.ribbon.map((it) => svgPath(it, { "stroke-linecap": "round" }));
    this.bent = [...ribbon.map((it) => this.straight(it, true)), ...this.letters.flat().map((it) => this.straight(it.path, false))];
    const mark = icon.mark.map((it) => svgPath(it, { "stroke-linecap": "round" }));
    this.curls = this.inTurn(mark.filter((it) => it.getAttribute("stroke-width") === "1.35"), 1.35);
    const outline = icon.outline.map((it) => svgPath([it[0], outlined(it[1]), outlined(it[2]), it[3]], { "stroke-linejoin": "round" }));
    const hung = group(...ribbon, ...this.letters.flat().map((it) => it.path));
    hung.setAttribute("clip-path", "url(#in-the-book)");
    this.svg.querySelectorAll("g").forEach((it) => it.remove());
    this.svg.append(hung, group(...outline), group(...mark));
    this.isWritten = false;
    this.draw();
  },

  /** All with the same speed. The next one begins just before the last one ends. */
  inTurn(paths, width) {
    let at = 0;
    const strokes = paths.map((path) => {
      const length = path.getTotalLength(), stroke = { path, length, width, from: at, to: at + length };
      at += length * .86;
      return stroke;
    });
    const end = strokes.at(-1).to;
    for (const stroke of strokes) { stroke.from /= end; stroke.to /= end; }
    return strokes;
  },

  /** What was drawn on the wave, as it is on a straight ribbon. */
  straight(path, slides) {
    const parts = path.getAttribute("d").split(/(-?[\d.]+,-?[\d.]+)/), points = [];
    for (let i = 1; i < parts.length; i += 2) {
      const [x, y] = parts[i].split(",").map(Number);
      points.push([i, x, y - this.drawnHeight(x)]);
    }
    return { path, parts, points, slides };
  },

  draw() {
    const share = (this.time - .25) / 1.8, open = Math.min(1, Math.max(0, share / .62));
    const shift = -200 * (1 - (this.soft(open) * .35 + (1 - (1 - open) ** 4) * .65));
    for (const { path, parts, points, slides } of this.bent) {
      for (const [i, x, y] of points) {
        const at = slides ? x + shift : x;
        parts[i] = `${at.toFixed(2)},${(y + this.height(at)).toFixed(2)}`;
      }
      path.setAttribute("d", parts.join(""));
    }
    if (this.isWritten) return;
    const writing = Math.min(1, Math.max(0, (share - .2) / .8)), pen = writing * .55 + this.soft(writing) * .45;
    this.isWritten = pen >= 1;
    for (const { path, length, width, from, to } of [...this.letters.flat(), ...this.curls]) {
      const part = Math.min(1, Math.max(0, (pen - from) / (to - from)));
      path.style.visibility = part ? "" : "hidden";
      path.setAttribute("stroke-dasharray", part >= 1 ? "none" : `${length * part} 999`);
      // It is put down gently
      path.setAttribute("stroke-width", width * (.35 + .65 * Math.min(1, part * 5)));
    }
  },

  start() {
    if (isStill()) {
      this.time = 1000;
      return this.draw();
    }
    let last = 0, isSeen = true, drawn = 0;
    const frame = (now) => {
      if (!isSeen) { last = 0; this.isMoving = false; return; }
      this.time += last ? Math.min((now - last) / 1000, .05) : 0;
      last = now;
      // The slow swaying doesn't need every frame
      if (!this.isWritten || now - drawn > 30) { this.draw(); drawn = now; }
      requestAnimationFrame(frame);
    };
    new IntersectionObserver(([it]) => {
      isSeen = it.isIntersecting;
      if (isSeen && !this.isMoving) { this.isMoving = true; requestAnimationFrame(frame); }
    }).observe(this.svg);
  }
};

// ---- The two pictures ----

const evening = new Night(document.querySelector(".evening .picture"));
const home = new Night(document.querySelector(".home .picture"), { camera: 620, stars: 40, house: true });
for (const night of [evening, home]) night.measure();
// Already on the way when the last picture comes into view
home.arrive(Math.max(-20, home.house - 245));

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

const rest = () => evening.width > 420 ? evening.width * .56 : evening.width * .3;
function begin() {
  banner.start();
  if (isStill()) return evening.arrive(rest());
  evening.walk(rest());
}
// Tap on the ground, and the walker goes there
document.querySelector(".evening").addEventListener("click", (event) => {
  if (event.target.closest("a, button")) return;
  const x = (event.clientX - evening.box.getBoundingClientRect().left) / evening.scale;
  if (isStill()) evening.arrive(x); else evening.walk(x, { speed: 52 });
});
new IntersectionObserver(([it], observer) => {
  if (!it.isIntersecting) return;
  observer.disconnect();
  const door = home.house + 5;
  if (isStill()) return home.arrive(door, { enter: true });
  home.walk(door, { speed: 46, enter: true });
}, { threshold: .55 }).observe(home.box);

document.fonts.load("40px Garamond").finally(() => setUpShelf(isStill));

const curtain = document.getElementById("opening");
function open() {
  memory.set("ruina-opening", "seen");
  curtain.hidden = false;
  return Opening.play(curtain, ICONS[0], "#2A4384", {
    leaving() { document.documentElement.classList.remove("opening"); begin(); },
    over() { curtain.hidden = true; }
  });
}
if (document.documentElement.classList.contains("opening")) {
  const scene = open();
  // For looking at one moment of it
  if (asked.has("at")) { scene.stop(); scene.draw(+asked.get("at")); }
} else {
  curtain.hidden = true;
  begin();
}
document.getElementById("again").addEventListener("click", () => {
  scrollTo({ top: 0, behavior: "instant" });
  banner.time = 0;
  banner.isWritten = false;
  banner.draw();
  evening.arrive(-30);
  document.documentElement.classList.add("opening");
  open();
});
