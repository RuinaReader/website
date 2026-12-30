// The intro on the first visit (FirstStartScene in the app): the book from the icon is still whole. A corner breaks off
// and turns to gold, then it breaks into pieces, and we fly between them into the page.
// Positions match the drawing of the icon, and times are in milliseconds.
"use strict";

const Opening = (() => {
  const APPEAR = 160, CURLS = 520, CRACK = 1250, CRACKED = 1530, BREAK = 1600, FINISHED = 2670, EXIT = 1700;
  // How far we are on the way to the corner (0 to 1) when it starts to crack, and when it falls apart
  const SPLIT = .2, APART = .56, CRACK_WIDTH = .28;
  const MIDDLE = [54.5, 56], STAR = [28, 71.4], HIT = [84, 34.6], SIDE = [-1.1, 1.5];
  const RINGS = [[5, 3.2], [9, 8.6]];

  const WHOLE_RIGHT = "M57.07,36.1 C62.66,30.89 73.03,29.07 84.7,31.48 C86.14,31.77 87,33.12 87,34.59 L87,65.85 C87,67.48 85.27,68.57 83.67,68.27 C74.89,66.64 66.92,67.42 61.29,70.21 C59.13,71.29 55.4,69.65 55.4,67.23 L55.4,40.4 C55.4,38.78 55.89,37.22 57.07,36.1 Z";
  const WHOLE_LEFT = "M50.93,36.1 C45.34,30.89 34.97,29.07 23.3,31.48 C21.86,31.77 21,33.12 21,34.59 L21,65.85 C21,67.48 22.73,68.57 24.33,68.27 C33.11,66.64 41.08,67.42 46.71,70.21 C48.87,71.29 52.6,69.65 52.6,67.23 L52.6,40.4 C52.6,38.78 52.11,37.22 50.93,36.1 Z";
  const WHOLE_EDGES = [
    "M58.31,37.41 C63.6,32.6 73.2,31 84.2,33.2 C84.9,33.35 85.2,33.9 85.2,34.6 L85.2,65.6 C85.2,66.3 84.7,66.6 84.1,66.5 C75.2,64.9 67,65.6 60.6,68.55 C59.2,69.2 57.2,68.3 57.2,67.1 L57.2,40.4 C57.2,39.2 57.5,38.2 58.31,37.41 Z",
    "M49.69,37.41 C44.4,32.6 34.8,31 23.8,33.2 C23.1,33.35 22.8,33.9 22.8,34.6 L22.8,65.6 C22.8,66.3 23.3,66.6 23.9,66.5 C32.8,64.9 41,65.6 47.4,68.55 C48.8,69.2 50.8,68.3 50.8,67.1 L50.8,40.4 C50.8,39.2 50.5,38.2 49.69,37.41 Z"
  ];
  // With the same lines as the corner in the drawing, so that one can turn into the other
  const CORNER_IN_PAGE = "M64.8,31.83 C70.29,30.13 77.23,29.94 84.7,31.48 C86.14,31.77 87,33.12 87,34.59 C87,41.6 87,48.6 87,56.4 C86.8,55 86.3,53.9 85.6,52.94 C83.88,50.4 82.16,47.86 80.44,45.32 C79.55,44.01 78.09,43.12 76.52,42.98 C75.92,42.93 75.32,42.88 74.72,42.82 C73.17,42.69 71.82,41.79 71.16,40.39 C70.09,38.1 69.02,35.82 67.95,33.53 C67.33,32.4 66.2,31.7 64.8,31.83 Z";
  const TEARS = [
    "M66.6,30.6 C67.2,31.6 67.6,32.7 67.95,33.53 L71.16,40.39 C71.82,41.79 73.17,42.69 74.72,42.82 L76.52,42.98 C78.09,43.12 79.55,44.01 80.44,45.32 L85.6,52.94 C86.3,53.9 86.9,55.2 87.6,57.2",
    "M20.4,51 C21,53.6 21.6,55.2 22.66,56.41 L27.28,61.74 C28.31,62.92 29.84,63.51 31.41,63.37 L37.35,62.83 C38.82,62.69 40.18,63.58 40.71,64.96 L41.18,66.17 C41.75,67.64 43,68.71 44.47,69.25 L47.5,70.9"
  ];
  const UNDERLINE = "M36,73.9 C43.4,74.6 48.5,76.9 51.7,80.8 C52.9,82.4 55,82.4 56.2,80.8 C61.8,73.9 72.5,72.2 86.5,75.2";
  const CRUMBS = [
    ["M21,53 L22.7,56.4 L27.3,61.7 L25.8,68 L22.6,68 L21,66 Z", 24.1, 60.5],
    ["M27.6,62 L31.4,63.4 L35.6,63 L34.6,67 L26.3,68 Z", 31, 65],
    ["M36,63 L38.6,63 L40.7,65 L41.8,67.2 L44.4,69.3 L40,68 L35,67 Z", 39.7, 66.2]
  ];

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const progress = (now, start, length) => clamp((now - start) / length);
  const easeOut = (v) => 1 - (1 - v) ** 3;
  const easeInOut = (v) => v < .5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2;
  const mix = (a, b, share) => a + (b - a) * share;
  const channels = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const blend = (a, b, share) => {
    const to = channels(b);
    return `rgb(${channels(a).map((c, i) => Math.round(mix(c, to[i], share))).join()})`;
  };

  /** A line that can be drawn in part, as with a pen. */
  function pen(d) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", "path");
    element.setAttribute("d", d);
    return { path: new Path2D(d), length: element.getTotalLength(), element };
  }

  function play(canvas, icon, light, done) {
    const c = canvas.getContext("2d");
    const mark = icon.mark;
    const solid = mark.filter((it) => it[2] === "none").map((it) => ({ d: PATHS[it[0]], color: it[1] }));
    const edges = mark.filter((it) => it[2] !== "none" && it[3] < 1).map((it) => ({ path: new Path2D(PATHS[it[0]]), color: it[2] }));
    const curls = mark.filter((it) => it[3] === 1.35).map((it) => pen(PATHS[it[0]]));
    const [left, right, underline, sideShape, gold] = solid;
    const paper = left.color, goldSide = sideShape.color;
    const brokenLeft = new Path2D(left.d), brokenRight = new Path2D(right.d), cover = new Path2D(underline.d);
    const star = solid.slice(5).map((it) => [new Path2D(it.d), it.color]);
    const wholeLeft = new Path2D(WHOLE_LEFT), wholeRight = new Path2D(WHOLE_RIGHT);
    const wholeEdges = WHOLE_EDGES.map((d) => new Path2D(d));
    const tears = TEARS.map(pen), underlinePen = pen(UNDERLINE);
    const crumbs = CRUMBS.map(([d, x, y], i) => ({ path: new Path2D(d), x, y, fall: 1 + i * .23, turn: i % 2 ? 95 : -70 }));
    const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);
    const cornerInPage = numbers(CORNER_IN_PAGE), cornerInIcon = numbers(gold.d);
    const piece = new Path2D(gold.d);
    const outline = pen(gold.d);
    const corners = Array.from({ length: 160 }, (_, i) => {
      const point = outline.element.getPointAtLength(outline.length * i / 160);
      return [point.x, point.y];
    });
    const shards = breakUp();

    let width, height, unit, farthest;
    function measure() {
      width = document.documentElement.clientWidth;
      height = innerHeight;
      const dots = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (width * height)));
      canvas.width = width * dots;
      canvas.height = height * dots;
      c.setTransform(dots, 0, 0, dots, 0, 0);
      paintGlow();
      unit = Math.min(width * .7, height * .42) / 74;
      // How large the corner must get to fill the whole screen
      farthest = 1.05 * Math.max(unit, ...corners.map(([x, y]) => Math.min(
        width / 2 / Math.max(Math.abs(x - HIT[0]), .01), height / 2 / Math.max(Math.abs(y - HIT[1]), .01)
      )));
    }

    /** Lamp light on the desk. It is so soft that a small picture of it is enough. */
    const glow = document.createElement("canvas");
    function paintGlow() {
      const w = glow.width = Math.ceil(width / 6), h = glow.height = Math.ceil(height / 6), g = glow.getContext("2d");
      const shade = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * .62);
      shade.addColorStop(0, light);
      shade.addColorStop(1, icon.bg);
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
    }

    /** The corner in pieces. Each piece is the area closest to its own center. */
    function breakUp() {
      const middles = RINGS.flatMap(([count, radius], ring) => Array.from({ length: count }, (_, i) => {
        const angle = (i + .28 * Math.sin(i * 2.4 + ring * 1.7)) / count * 2 * Math.PI + ring * .5;
        const distance = radius * (1 + .16 * Math.cos(i * 3.1 + ring));
        return [HIT[0] + distance * Math.cos(angle), HIT[1] + distance * Math.sin(angle)];
      }));
      return middles.flatMap((middle, i) => {
        let cell = corners;
        for (const other of middles) if (other !== middle) cell = nearer(cell, middle, other);
        if (cell.length < 3) return [];
        const xs = cell.map((p) => p[0]), ys = cell.map((p) => p[1]);
        const path = new Path2D();
        cell.forEach(([x, y], n) => n ? path.lineTo(x, y) : path.moveTo(x, y));
        path.closePath();
        return [{
          path, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2,
          turn: (i % 2 ? -46 : 38) * (1 + .4 * Math.sin(i * 1.9)),
          speed: 1 + .5 * (1 - Math.hypot(middle[0] - HIT[0], middle[1] - HIT[1]) / 16)
        }];
      });
    }

    /** The part of a shape that is nearer to one point than to another. */
    function nearer(shape, point, other) {
      const side = ([x, y]) => (x - (point[0] + other[0]) / 2) * (point[0] - other[0]) + (y - (point[1] + other[1]) / 2) * (point[1] - other[1]);
      return shape.flatMap((from, i) => {
        const to = shape[(i + 1) % shape.length], a = side(from), b = side(to);
        const kept = a >= 0 ? [from] : [];
        if (a >= 0 !== b >= 0) kept.push([mix(from[0], to[0], a / (a - b)), mix(from[1], to[1], a / (a - b))]);
        return kept;
      });
    }

    const inside = (draw) => { c.save(); draw(); c.restore(); };
    const around = ([x, y], degrees, size = 1) => {
      c.translate(x, y);
      c.rotate(degrees * Math.PI / 180);
      c.scale(size, size);
      c.translate(-x, -y);
    };
    const fill = (path, color) => { c.fillStyle = color; c.fill(path); };
    const stroke = (path, color, thick) => { c.strokeStyle = color; c.lineWidth = thick; c.stroke(path); };
    const part = (line, share) => {
      if (share <= 0) return;
      c.setLineDash(share >= 1 ? [] : [line.length * share, line.length * 2]);
      c.stroke(line.path);
      c.setLineDash([]);
    };

    function drawBook(now) {
      const there = progress(now, APPEAR, 220), broken = now >= BREAK;
      c.globalAlpha = there;
      fill(broken ? brokenLeft : wholeLeft, paper);
      fill(broken ? brokenRight : wholeRight, paper);
      for (const edge of broken ? edges.slice(0, 2).map((it) => it.path) : wholeEdges) stroke(edge, edges[0].color, .55);
      c.globalAlpha = 1;
      c.lineWidth = 1.35;
      const written = progress(now, CURLS, 700);
      // The small curl on each page starts once the large one has passed it
      curls.forEach((curl, i) => part(curl, easeOut(i % 2 ? progress(written, .3, .7) : progress(written, 0, .85))));
      if (!broken) {
        // Slowly at first. Then it holds for a moment, before it gives way
        const crack = progress(now, CRACK, CRACKED - CRACK);
        c.strokeStyle = icon.bg;
        c.lineWidth = .35 + .7 * crack;
        for (const tear of tears) part(tear, crack * crack);
        return;
      }
      const seconds = (now - BREAK) / 1000;
      c.globalAlpha = 1 - progress(seconds, .18, .3);
      if (c.globalAlpha > 0) for (const crumb of crumbs) inside(() => {
        c.translate(-1.1 - 14 * seconds * crumb.fall, .9 - 6 * seconds + 70 * seconds * seconds * crumb.fall);
        around([crumb.x, crumb.y], crumb.turn * seconds);
        fill(crumb.path, paper);
      });
      c.globalAlpha = 1;
      const shown = progress(now, BREAK + 140, 340);
      // A little too large at first
      if (shown > 0) inside(() => {
        around(STAR, -50 * (1 - easeOut(shown)), Math.max(.001, 1 + 2.4 * (shown - 1) ** 3 + 1.4 * (shown - 1) ** 2));
        for (const [path, color] of star) fill(path, color);
      });
      // The cover under the pages runs from the star to the other side
      const run = easeOut(progress(now, BREAK + 240, 380));
      if (run >= 1) fill(cover, paper);
      else if (run > 0) inside(() => {
        c.clip(cover);
        c.strokeStyle = paper;
        c.lineWidth = 7;
        part(underlinePen, run);
      });
    }

    /** The corner comes off the page, and changes its place, shape and color as it moves. */
    function drawCorner(now) {
      if (now < BREAK) return;
      // It has to come off in the very first frame, or the page would look whole again for a moment
      const way = progress(now, BREAK - 45, 450), back = way - 1;
      const golden = easeInOut(progress(way, .05, .6));
      const at = cornerInIcon.map((to, i) => mix(cornerInPage[i], to, 1 + 2.6 * back ** 3 + 1.6 * back ** 2));
      const corner = new Path2D();
      corner.moveTo(at[0], at[1]);
      for (let i = 2; i < at.length; i += 6) corner.bezierCurveTo(...at.slice(i, i + 6));
      corner.closePath();
      inside(() => {
        around(HIT, -9 * Math.sin(way * Math.PI));
        // Its side grows out from under it
        inside(() => { c.translate(SIDE[0] * golden, SIDE[1] * golden); fill(corner, goldSide); });
        fill(corner, blend(paper, gold.color, golden));
        c.globalAlpha = progress(way, .7, .3);
        stroke(edges[2].path, edges[2].color, .6);
      });
    }

    /** The pieces fly toward us and off the screen, the middle ones faster. */
    function place(shard, away) {
      const dx = shard.x - HIT[0], dy = shard.y - HIT[1], far = Math.max(Math.hypot(dx, dy), .1), way = away * shard.speed;
      c.translate(shard.x + dx / far * way * 7 + dx * way * .7, shard.y + dy / far * way * 7 + dy * way * .7);
      c.rotate(shard.turn * way * Math.PI / 180);
      const size = 1 + way * .5;
      // It tumbles: from the side it is narrow
      c.scale(size * Math.max(.2, Math.abs(Math.cos(way * 1.1))), size);
      c.translate(-shard.x, -shard.y);
    }

    function drawShards(exit, apart) {
      if (apart <= 0) {
        inside(() => { c.translate(...SIDE); fill(piece, goldSide); });
        fill(piece, gold.color);
        // This line fades out just before the corner breaks apart
        c.globalAlpha = 1 - progress(exit, APART - .16, .16);
        stroke(edges[2].path, edges[2].color, .6);
        c.globalAlpha = 1;
        // The cracks run from the place where it was hit
        const crack = progress(exit, SPLIT, APART - SPLIT);
        if (crack > 0) inside(() => {
          const reach = new Path2D();
          reach.arc(...HIT, easeInOut(crack) * 17, 0, 7);
          c.clip(reach);
          for (const shard of shards) stroke(shard.path, goldSide, mix(.12, CRACK_WIDTH, crack));
        });
        return;
      }
      // Where the corner was, the page can be seen. The hole keeps growing, and fills the screen before the last piece is gone
      inside(() => {
        around(HIT, 0, 1 + 1.4 * apart * apart);
        c.globalCompositeOperation = "destination-out";
        fill(piece, "#000");
      });
      const away = apart * apart * .6 + apart * .25, side = mix(1, .6, Math.min(1, apart * 3));
      for (const shard of shards) inside(() => { place(shard, away); c.translate(SIDE[0] * side, SIDE[1] * side); fill(shard.path, goldSide); });
      for (const shard of shards) inside(() => {
        place(shard, away);
        fill(shard.path, gold.color);
        c.globalAlpha = 1 - Math.min(1, apart * 3);
        if (c.globalAlpha > 0) stroke(shard.path, goldSide, CRACK_WIDTH);
      });
    }

    let time = 0, last = 0, cut = -1, over = false, leaving = false;
    function leave() {
      if (!leaving) done.leaving?.();
      leaving = true;
    }
    function finish() {
      if (over) return;
      over = true;
      leave();
      removeEventListener("resize", measure);
      for (const kind of ["pointerdown", "keydown", "wheel"]) removeEventListener(kind, skip);
      done.over?.();
    }
    /** Skips the rest, for people who don't want to wait. */
    function skip() {
      if (cut < 0) cut = time;
      leave();
    }

    function draw(now) {
      const exit = progress(now, FINISHED, EXIT), gone = cut < 0 ? 0 : progress(now, cut, 200);
      if (exit >= 1 || gone >= 1) return false;
      const apart = progress(exit, APART, 1 - APART);
      if (apart > 0) leave();
      canvas.style.opacity = 1 - gone;
      // Faster and faster, until we are through
      const move = exit ** 1.45, grown = easeInOut(progress(now, APPEAR, 560));
      const size = mix(unit * .45, unit, grown), scale = size * Math.exp(Math.log(farthest / unit) * move);
      c.fillStyle = icon.bg;
      c.fillRect(0, 0, width, height);
      c.globalAlpha = .5 * easeInOut(progress(now, 200, 900));
      c.drawImage(glow, 0, 0, width, height);
      c.globalAlpha = 1;
      c.lineCap = c.lineJoin = "round";
      inside(() => {
        // Move in on the corner, until it is in the middle of the screen
        c.translate(
          mix(width / 2 + (HIT[0] - MIDDLE[0]) * size, width / 2, move), mix(height / 2 + (HIT[1] - MIDDLE[1]) * size, height / 2, move)
        );
        c.scale(scale, scale);
        // It gives way under the crack, and jumps when it breaks
        const calm = 1 - easeOut(progress(now, BREAK, 140)), shake = progress(now, CRACK, CRACKED - CRACK) * calm;
        const middle = [MIDDLE[0] - HIT[0], MIDDLE[1] - HIT[1]];
        if (shake > 0) around(middle, Math.sin(now * .09) * .9 * shake);
        if (now >= BREAK && calm > 0) around(middle, 0, 1 + .04 * calm);
        c.translate(-HIT[0], -HIT[1]);
        drawBook(now);
        if (exit > 0) drawShards(exit, apart); else drawCorner(now);
      });
      return true;
    }

    measure();
    addEventListener("resize", measure);
    for (const kind of ["pointerdown", "keydown", "wheel"]) addEventListener(kind, skip, { passive: true });
    requestAnimationFrame(function frame(now) {
      if (over) return;
      // After a slow frame, carry on from the same place instead of jumping ahead
      time += last ? Math.min(now - last, 50) : 0;
      last = now;
      if (draw(time)) requestAnimationFrame(frame); else finish();
    });
    return { draw, stop: () => { over = true; } };
  }

  return { play };
})();
