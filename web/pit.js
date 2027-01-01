// An open pit in 3D, drawn on a plain canvas: one block per section, outermost bench first.
// Nothing moves unless the visitor turns it or an answer is found, so it costs no battery at rest.

export function createPit(canvas, sections, { pick, hover }) {
  const g = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const colour = (name) => css.getPropertyValue(name).trim().match(/\w\w/g).map((h) => parseInt(h, 16));
  const tone = { osh: colour('--osh'), mmdr: colour('--mmdr'), found: colour('--found') };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const longest = Math.max(...sections.map((s) => s.parts.reduce((a, p) => a + p.text.length, 0)));

  const FLOOR = -5.9, cells = [];
  for (let half = 8, level = 0; cells.length < sections.length; half--, level++) {
    const ring = [];
    for (let i = -half; i < half; i++) ring.push([i, -half]);
    for (let i = -half; i < half; i++) ring.push([half, i]);
    for (let i = half; i > -half; i--) ring.push([i, half]);
    for (let i = half; i > -half; i--) ring.push([-half, i]);
    for (const [x, z] of ring) {
      const s = sections[cells.length];
      if (!s) break;
      const size = s.parts.reduce((a, p) => a + p.text.length, 0) / longest;
      cells.push({ s, x, z, top: 1 - level * 1.55 + Math.sqrt(size) * 1.1, foot: level ? Math.max(FLOOR, -level * 1.55 - 1.2) : FLOOR, rise: 0, goal: 0 });
    }
  }

  let yaw = calm.matches ? 0.62 : -0.5, goal = 0.62, width = 0, height = 0, scale = 1, over = null, running = false, shapes = [];
  const PITCH = 0.72, sin = Math.sin(PITCH), cos = Math.cos(PITCH);
  const point = (x, y, z) => {
    const a = x * Math.cos(yaw) - z * Math.sin(yaw), b = x * Math.sin(yaw) + z * Math.cos(yaw);
    return [width / 2 + a * scale, height * 0.43 + (b * sin - y * cos) * scale];
  };
  const shade = (rgb, k) => `rgb(${rgb.map((v) => Math.round(Math.min(255, v * k))).join(' ')})`;

  function draw() {
    g.clearRect(0, 0, width, height);
    shapes = [];
    const depth = (c) => c.x * Math.sin(yaw) + c.z * Math.cos(yaw);
    const floor = 4.55;
    const ground = [[-floor, -floor], [floor, -floor], [floor, floor], [-floor, floor]].map(([x, z]) => point(x, FLOOR, z));
    fill(ground, shade(tone.osh, 0.5));
    for (const c of [...cells].sort((a, b) => depth(a) - depth(b))) {
      const lit = c.rise > 0.02, r = 0.46, y = c.top + c.rise * 2.6;
      const rgb = lit ? tone.found : tone[c.s.law.id];
      const k = (c === over ? 1.5 : 1) * (lit ? 1 : 0.86 + 0.14 * ((c.x * 7 + c.z * 13) % 3));
      const corner = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([dx, dz]) => [c.x + dx, c.z + dz]);
      for (let i = 0; i < 4; i++) {
        const [a, b] = [corner[i], corner[(i + 1) % 4]];
        const nx = b[1] - a[1], nz = a[0] - b[0];
        if (nx * Math.sin(yaw) + nz * Math.cos(yaw) <= 0) continue;
        const light = nx * Math.cos(yaw) - nz * Math.sin(yaw);
        fill([point(a[0], y, a[1]), point(b[0], y, b[1]), point(b[0], c.foot, b[1]), point(a[0], c.foot, a[1])], shade(rgb, k * (0.62 + 0.14 * light)));
      }
      const lid = corner.map(([x, z]) => point(x, y, z));
      fill(lid, shade(rgb, k * 1.18));
      shapes.push({ c, lid });
    }
  }
  function fill(points, style) {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = g.strokeStyle = style;
    g.fill();
    g.lineWidth = 0.6;
    g.stroke();
  }

  function tick() {
    let moving = Math.abs(goal - yaw) > 0.002;
    yaw = moving && !calm.matches ? yaw + (goal - yaw) * 0.07 : goal;
    for (const c of cells) {
      if (Math.abs(c.goal - c.rise) > 0.01) { c.rise = calm.matches ? c.goal : c.rise + (c.goal - c.rise) * 0.12; moving = true; } else c.rise = c.goal;
    }
    draw();
    running = moving && !calm.matches;
    if (running) requestAnimationFrame(tick);
  }
  const wake = () => { if (!running) { running = true; requestAnimationFrame(tick); } };

  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const dense = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * dense);
    canvas.height = Math.round(box.height * dense);
    g.setTransform(dense, 0, 0, dense, 0, 0);
    [width, height] = [box.width, box.height];
    scale = Math.min(width / 25, height / 21.5);
    wake();
  }).observe(canvas);

  const at = (event) => {
    const box = canvas.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    return shapes.findLast(({ lid }) => lid.reduce((inside, [ax, ay], i) => {
      const [bx, by] = lid[(i + 3) % 4];
      return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside;
    }, false))?.c || null;
  };
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, from: goal, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
      if (drag.moved) { goal = drag.from - (e.clientX - drag.x) * 0.008; wake(); }
      return;
    }
    const c = at(e);
    if (c !== over) { over = c; canvas.classList.toggle('over', !!c); hover(c?.s || null); wake(); }
  });
  canvas.addEventListener('pointerup', (e) => { const c = !drag?.moved && at(e); drag = null; if (c) pick(c.s); });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { if (over) { over = null; hover(null); wake(); } });

  return {
    light(ids) {
      for (const c of cells) c.goal = ids.includes(c.s.id) ? 1 : 0;
      if (ids.length) {
        const c = cells.find((x) => x.s.id === ids[0]);
        // Turns the best answer to the far wall, where the pit does not hide it, by the shorter way round.
        const face = Math.atan2(c.x, c.z) + Math.PI;
        goal = yaw + ((((face - yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      }
      wake();
    },
  };
}
