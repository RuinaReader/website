// The books on the shelf: cloth bindings with a stamped pattern, as the app makes them for books without a cover
// (ClothBinding), and marbled paper on the inside (MarbledPaper).
"use strict";

const Binding = (() => {
  function paint(canvas, title, { cloth, foil, petals, filled }, width) {
    const dots = Math.min(devicePixelRatio || 1, 2), w = width, h = width * 1.5;
    canvas.width = w * dots;
    canvas.height = h * dots;
    const c = canvas.getContext("2d");
    c.scale(dots, dots);
    c.fillStyle = cloth;
    c.fillRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = foil;

    const step = w / 5;
    c.save();
    c.beginPath();
    c.rect(w * .08, w * .08, w * .84, h - w * .16);
    c.clip();
    c.lineWidth = w * .007;
    for (let row = 0; row * step * .86 < h + step; row++) for (let column = 0; column <= 5; column++) for (let i = 0; i < petals; i++) {
      c.save();
      c.translate(column * step - (row % 2 ? 0 : step / 2), row * step * .86);
      c.rotate(i * 2 * Math.PI / petals);
      c.beginPath();
      c.ellipse(0, -step * .24, step * .08, step * .17, 0, 0, 7);
      if (filled) c.fill(); else c.stroke();
      c.restore();
    }
    c.restore();
    c.lineWidth = w * .012;
    c.strokeRect(w * .06, w * .06, w * .88, h - w * .12);

    c.fillStyle = cloth;
    c.fillRect(w * .13, h * .27, w * .74, h * .43);
    c.lineWidth = w * .008;
    c.strokeRect(w * .16, h * .27 + w * .03, w * .68, h * .43 - w * .06);
    c.fillStyle = foil;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const lines = title.split("|");
    let size = w * .16;
    c.font = `${size}px Garamond`;
    size *= Math.min(1, w * .6 / Math.max(...lines.map((it) => c.measureText(it).width)));
    c.font = `${size}px Garamond`;
    lines.forEach((it, i) => c.fillText(it, w / 2, h * .487 + (i - (lines.length - 1) / 2) * size * 1.06));

    // The groove along the spine: this is what makes it look like a real cover
    const hinge = c.createLinearGradient(0, 0, w, 0);
    for (const [at, color] of [
      [0, "#0000004d"], [.018, "#ffffff29"], [.045, "#ffffff08"], [.06, "#0000004d"], [.078, "#ffffff21"], [.11, "#ffffff00"],
      [.97, "#00000000"], [1, "#0000002e"]
    ]) hinge.addColorStop(at, color);
    c.fillStyle = hinge;
    c.fillRect(0, 0, w, h);
  }

  /** Combed marbled paper, as glued inside the covers of old books. */
  function marble(canvas, colors, seed, width, height) {
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext("2d"), image = c.createImageData(width, height);
    const rgb = colors.map((color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)));
    const { sin, abs, floor } = Math;
    for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const u = x / width * 5.2, v = y / width * 5.2;
      // The comb pulls the bands into points
      const t = 1.15 * v + .55 * sin(1.3 * u + seed) + .28 * sin(2.9 * u + 1.7 * v + 2 * seed) + .16 * sin(5.3 * v - 2.1 * u) +
        .62 * abs(u * 1.7 % 2 - 1) + .1 * sin(21 * u);
      const f = t * 2.7 + .2 * sin(7 * u + 6 * v), band = floor(f), share = Math.max(0, (f - band - .82) / .18);
      const count = rgb.length, a = rgb[(band % count + count) % count], b = rgb[((band + 1) % count + count) % count];
      for (let n = 0; n < 3; n++) image.data[i++] = a[n] + (b[n] - a[n]) * share;
      image.data[i++] = 255;
    }
    c.putImageData(image, 0, 0);
  }

  return { paint, marble };
})();

const BINDINGS = {
  formats: { cloth: "#2F5E7A", foil: "#F2E3BE", petals: 6, filled: true, ribbon: .3 },
  series: { cloth: "#7A2F3A", foil: "#F0C987", petals: 5, filled: false, pile: ["#40366F", "#2E5B45"] },
  listen: { cloth: "#2E5B45", foil: "#E9DDB0", petals: 8, filled: true, ribbon: .62 },
  devices: { cloth: "#40366F", foil: "#E6C9F0", petals: 4, filled: true, ribbon: .45 },
  extensions: { cloth: "#8A4B22", foil: "#F6DDB3", petals: 7, filled: false },
  nothing: { cloth: "#6B2B57", foil: "#F5C9B8", petals: 5, filled: true }
};

function setUpShelf(isStill) {
  const dialog = document.getElementById("open-book"), book = dialog.querySelector(".tome");
  const [front, inner] = dialog.querySelectorAll(".lid canvas"), page = dialog.querySelector(".text");

  // One book at a time, when the browser has time
  const buttons = [...document.querySelectorAll(".shelf button")], later = window.requestIdleCallback ?? ((it) => setTimeout(it, 30));
  const next = () => {
    const button = buttons.shift();
    if (!button) return;
    bind(button);
    later(next, { timeout: 200 });
  };
  next();

  function bind(button) {
    const look = BINDINGS[button.dataset.book];
    const marbled = [look.cloth, "#F0E8CD", "#1C2F60", look.foil, "#8E2B3A"];
    const stand = button.querySelector(".stand");
    Binding.paint(stand.querySelector("canvas"), button.dataset.title, look, 220);
    const edge = document.createElement("canvas");
    Binding.marble(edge, marbled, look.petals, 12, 170);
    stand.style.setProperty("--edge", `url(${edge.toDataURL()})`);
    stand.style.setProperty("--cloth", look.cloth);
    if (look.ribbon) {
      const ribbon = stand.appendChild(document.createElement("i"));
      ribbon.style.setProperty("--read", look.ribbon);
      ribbon.style.background = look.foil;
    }
    for (const [i, cloth] of (look.pile ?? []).entries()) {
      const other = document.createElement("canvas");
      other.className = `behind n${i}`;
      Binding.paint(other, " ", { ...look, cloth, petals: 4 + i * 2, filled: true }, 220);
      stand.prepend(other);
    }

    button.addEventListener("click", () => {
      Binding.paint(front, button.dataset.title, look, 380);
      Binding.marble(inner, marbled, look.petals, 380, 570);
      book.style.setProperty("--cloth", look.cloth);
      page.replaceChildren(...button.nextElementSibling.cloneNode(true).childNodes);
      dialog.setAttribute("aria-label", button.dataset.title.replaceAll("|", " "));
      const from = stand.getBoundingClientRect();
      dialog.classList.remove("shut");
      dialog.showModal();
      if (isStill()) return;
      // The book comes from its place on the shelf and opens as it moves
      const lid = book.querySelector(".lid"), to = lid.getBoundingClientRect();
      const scale = from.width / to.width;
      book.animate(
        [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`, transformOrigin: `${to.left - book.getBoundingClientRect().left}px 0` },
          { transform: "none", transformOrigin: `${to.left - book.getBoundingClientRect().left}px 0` }],
        { duration: 520, easing: "cubic-bezier(.3,.8,.3,1)" }
      );
      lid.animate([{ transform: "rotateY(0)" }, { transform: "rotateY(-180deg)" }], { duration: 680, delay: 260, easing: "cubic-bezier(.45,.05,.3,1)", fill: "backwards" });
    });
  }

  function shut() {
    if (isStill()) return dialog.close();
    dialog.classList.add("shut");
    setTimeout(() => dialog.close(), 180);
  }
  dialog.querySelector(".close").addEventListener("click", shut);
  dialog.addEventListener("click", (event) => { if (!event.target.closest(".tome")) shut(); });
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); shut(); });
}
