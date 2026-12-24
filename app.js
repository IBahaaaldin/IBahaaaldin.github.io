// Everything that moves. The pages read fine without it.
const root = document.documentElement;
const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const moving = () => root.dataset.motion !== 'off';
const mouse = matchMedia('(hover:hover) and (pointer:fine)');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs fn once, the first time el is on screen.
function once(el, fn, threshold = 0.4) {
  if (!el) return;
  new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(el); }
  }, { threshold }).observe(el);
}

/* Headlines: letters get lighter near the pointer, and a click sends out a ring. */
function kinetic(h) {
  const lines = h.innerHTML.split(/<br\s*\/?>/).map((s) => s.trim());
  h.setAttribute('aria-label', lines.join(' ').replace(/&amp;/g, '&'));
  let letters = [], ring = null, point = null, running = false, width = 0;

  function build() {
    const rest = +getComputedStyle(h).fontWeight;
    h.innerHTML = lines.map((l) => l.split(/\s+/).map((w) => `<span>${w}</span>`).join(' ')).join('<br>');
    const rows = [];
    let top = null;
    for (const w of $$('span', h)) {
      if (top === null || Math.abs(w.offsetTop - top) > 5) { rows.push([]); top = w.offsetTop; }
      rows.at(-1).push(w.textContent);
    }
    h.replaceChildren(...rows.map((words) => {
      const row = document.createElement('span');
      row.className = 'row';
      row.setAttribute('aria-hidden', 'true');
      words.forEach((word, i) => {
        if (i) row.append(' ');
        // Arabic letters join, so an Arabic word moves as one piece.
        for (const part of /[\u0600-\u06ff]/.test(word) ? [word] : word) {
          const s = document.createElement('span');
          s.textContent = part;
          row.append(s);
        }
      });
      return row;
    }));
    const box = h.getBoundingClientRect();
    width = box.width;
    letters = $$('.row > span', h).map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top, now: rest, shown: rest };
    });
  }

  function frame(time) {
    const rest = +getComputedStyle(h).fontWeight;
    const box = h.getBoundingClientRect();
    let busy = Boolean(point);
    const far = ring ? (time - ring.start) * 1.1 : 0;
    if (ring && far > box.width + 400) ring = null;
    for (const l of letters) {
      let pull = 0;
      if (point) pull = clamp(1 - Math.hypot(point.x - box.left - l.x, point.y - box.top - l.y) / 210, 0, 1);
      if (ring) pull = Math.max(pull, Math.exp(-(((Math.hypot(ring.x - l.x, ring.y - l.y) - far) / 90) ** 2)));
      const goal = rest - (rest - 400) * pull;
      l.now += (goal - l.now) * 0.2;
      if (Math.abs(goal - l.now) > 1) busy = true;
      const w = Math.round(l.now);
      if (w !== l.shown) { l.el.style.fontWeight = l.shown = w; }
    }
    if (busy || ring) requestAnimationFrame(frame);
    else { running = false; letters.forEach((l) => { l.el.style.fontWeight = ''; }); }
  }
  const run = () => { if (!running && moving()) { running = true; requestAnimationFrame(frame); } };
  const pulse = (x, y) => { ring = { x, y, start: performance.now() }; run(); };

  const area = h.closest('.hero, .case, footer');
  area.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { point = { x: e.clientX, y: e.clientY }; run(); } });
  area.addEventListener('pointerleave', () => { point = null; });
  area.addEventListener('click', (e) => {
    if (e.target.closest('a,button')) return;
    const b = h.getBoundingClientRect();
    pulse(e.clientX - b.left, e.clientY - b.top);
  });
  build();
  new ResizeObserver(() => { if (Math.abs(h.clientWidth - width) > 1) build(); }).observe(h);
  document.addEventListener('look', build);
  once(h, () => pulse(root.dir === 'rtl' ? width : 0, 0));
}

/* The character: its eyes follow the pointer, and it blinks. */
function portrait(box) {
  const eyes = $('.eyes', box);
  let raf = 0;
  addEventListener('pointermove', (e) => {
    if (!moving() || raf || scrollY > innerHeight) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = eyes.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      const far = Math.hypot(x, y) || 1, pull = Math.min(1, far / 260);
      box.style.setProperty('--ex', (x / far * pull).toFixed(3));
      box.style.setProperty('--ey', (y / far * pull).toFixed(3));
      if (e.pointerType !== 'mouse') return;
      box.style.setProperty('--x', (e.clientX / innerWidth * 2 - 1).toFixed(3));
      box.style.setProperty('--y', (e.clientY / innerHeight * 2 - 1).toFixed(3));
    });
  }, { passive: true });
  const blink = () => { if (moving()) { eyes.classList.add('shut'); setTimeout(() => eyes.classList.remove('shut'), 130); } };
  box.addEventListener('click', blink);
  setInterval(() => { if (!document.hidden && scrollY < innerHeight) blink(); }, 4200);
}

/* What I do: tabs with a working sample inside each. */
function tabs(list) {
  const buttons = $$('[role=tab]', list), panels = buttons.map((b) => $(`#${b.getAttribute('aria-controls')}`));
  function pick(i, focus) {
    buttons.forEach((b, n) => {
      b.setAttribute('aria-selected', n === i);
      b.tabIndex = n === i ? 0 : -1;
      panels[n].hidden = n !== i;
    });
    if (moving()) panels[i].animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (focus) buttons[i].focus();
  }
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => pick(i));
    b.addEventListener('keydown', (e) => {
      const flip = root.dir === 'rtl' ? -1 : 1;
      const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: flip, ArrowLeft: -flip }[e.key];
      const to = e.key === 'Home' ? 0 : e.key === 'End' ? 3 : step && (i + step + buttons.length) % buttons.length;
      if (to !== undefined) { e.preventDefault(); pick(to, true); }
    });
  });
  panels.forEach((p, n) => { p.hidden = n !== 0; });
  panels[0].parentElement.dataset.on = '';
}

/* 1: a shop with a lamp in 3D. */
async function shop(box) {
  const canvas = $('canvas', box), light = $('.light input', box), buy = $('.shop-buy button', box), bag = $('output', box), bagIcon = $('.bag', box);
  let lamp = null;
  buy.addEventListener('click', () => {
    bag.textContent = +bag.textContent + 1;
    buy.textContent = buy.dataset.added;
    if (moving()) bagIcon.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 350, easing: 'cubic-bezier(.3,1.45,.45,1)' });
  });
  try {
    const three = await import('./vendor/lamp.js');
    lamp = three.lamp(canvas, (on) => box.style.setProperty('--lit', on.toFixed(3)));
  } catch { box.classList.add('flat'); return; }
  const size = () => { if (box.clientWidth) lamp.size(box.clientWidth, box.clientHeight, root.dir === 'rtl'); };
  lamp.still(!moving());
  document.addEventListener('look', () => lamp.still(!moving()));
  size();
  new ResizeObserver(size).observe(box);
  box.classList.add('ready');
  lamp.turn(1.7);
  light.addEventListener('change', () => lamp.light(light.checked));
  $('fieldset', box).addEventListener('change', (e) => lamp.finish(+e.target.value));
  canvas.addEventListener('pointerdown', (e) => {
    let x = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    const drag = (m) => { lamp.turn((m.clientX - x) * 0.011); x = m.clientX; };
    canvas.addEventListener('pointermove', drag);
    canvas.addEventListener('lostpointercapture', () => canvas.removeEventListener('pointermove', drag), { once: true });
  });
  canvas.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -0.35, ArrowRight: 0.35 }[e.key];
    if (by) { e.preventDefault(); lamp.turn(by); }
  });
}

/* 2: a booking platform. Seats in curved rows, and a ticket that adds up. */
function hall(box) {
  const t = JSON.parse(box.dataset.hall), svg = $('svg', box), chosen = $('.chosen', box), sum = $('.ticket-sum', box), pay = $('button', box);
  const NS = 'http://www.w3.org/2000/svg';
  const add = (tag, attrs, to = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); to.append(e); return e; };
  const money = (n) => t.currency.replace('{n}', n.toLocaleString('en'));
  const narrow = matchMedia('(max-width:860px)').matches;
  const [rows, first, gap, pitch, r, half] = narrow ? [5, 140, 38, 38, 14, 0.86] : [11, 140, 31, 28, 10.6, 0.6];
  const at = (radius, a) => [(300 + radius * Math.sin(a)).toFixed(1), (radius * Math.cos(a) - 48).toFixed(1)];
  const deep = first + gap * (rows - 1), wide = deep * Math.sin(half) + r + 8;
  svg.setAttribute('viewBox', `${300 - wide} 0 ${wide * 2} ${deep - 48 + r + 6}`);
  add('path', { class: 'glow', d: `M${at(78, -0.95)}A78 78 0 0 0 ${at(78, 0.95)}L${at(deep, half)}A${deep} ${deep} 0 0 1 ${at(deep, -half)}Z` });
  add('path', { class: 'stage', d: `M${at(92, -1.02)}A92 92 0 0 0 ${at(92, 1.02)}Z` });
  add('text', { x: 300, y: 27, 'text-anchor': 'middle' }).textContent = t.stage;
  const seats = [];
  for (let row = 0; row < rows; row++) {
    const radius = first + row * gap, count = Math.floor((2 * half * radius) / pitch / 2) * 2;
    for (let n = 0; n < count; n++) {
      const a = (n - (count - 1) / 2) * (pitch / radius) + (n < count / 2 ? -0.5 : 0.5) * (12 / radius);
      const [cx, cy] = at(radius, a);
      const s = { row, n: n + 1, cx: +cx, cy: +cy, price: row < rows * 0.2 ? 350 : row < rows * 0.6 ? 220 : 120, on: false, taken: ((row * 7 + n * 13 + ((row * n) % 5) * 3) % 11) < 3 };
      s.name = `${t.row} ${'ABCDEFGHIJK'[row]}${t.comma}${t.seat} ${s.n}`;
      s.el = add('circle', { cx, cy, r, role: 'checkbox', tabindex: -1, class: `z${s.price}` });
      if (s.taken) s.el.setAttribute('aria-disabled', 'true');
      seats.push(s);
    }
  }
  let paid = false, spot = null;
  function show() {
    const mine = seats.filter((s) => s.on);
    seats.forEach((s) => { s.el.setAttribute('aria-checked', s.on); s.el.setAttribute('aria-label', `${s.name}${t.comma}${s.taken ? t.taken : money(s.price)}`); });
    chosen.replaceChildren(...(mine.length ? mine : [null]).map((s) => {
      const p = document.createElement('p');
      if (!s) { p.textContent = t.none; return p; }
      const b = document.createElement('b');
      b.textContent = money(s.price);
      p.append(s.name, b);
      return p;
    }));
    if (paid) { const p = document.createElement('p'); p.className = 'done'; p.textContent = t.done; chosen.prepend(p); }
    $('b', sum).textContent = money(mine.reduce((n, s) => n + s.price, 0));
    pay.textContent = paid ? t.again : t.pay;
    pay.disabled = !mine.length;
    box.classList.toggle('paid', paid);
  }
  const free = () => { if (paid) { paid = false; seats.forEach((s) => { s.on = false; }); } };
  function toggle(s) {
    if (s.taken) return;
    free();
    if (!s.on && seats.filter((o) => o.on).length > 3) seats.find((o) => o.on).on = false;
    s.on = !s.on;
    if (moving()) s.el.animate([{ r: `${r * 1.5}px` }, { r: `${r}px` }], { duration: 300, easing: 'cubic-bezier(.3,1.45,.45,1)' });
    show();
  }
  const near = (list, x, y) => list.reduce((best, s) => { const far = Math.hypot(s.cx - x, s.cy - y); return far < best[1] ? [s, far] : best; }, [null, Infinity]);
  function focus(s, go) { spot?.el.setAttribute('tabindex', -1); spot = s; s.el.setAttribute('tabindex', 0); if (go) s.el.focus(); }
  // A finger rarely lands on the exact seat, so the nearest one is taken.
  svg.addEventListener('click', (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const [s, far] = near(seats, p.x, p.y);
    if (far < pitch * 0.75) { focus(s); toggle(s); }
  });
  svg.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(spot); return; }
    const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [0, 0];
    if (!x && !y) return;
    e.preventDefault();
    const line = seats.filter((s) => s.row === spot.row + y);
    const next = x ? line.find((s) => s.n === spot.n + x) : near(line, spot.cx, spot.cy)[0];
    if (next) focus(next, true);
  });
  pay.addEventListener('click', () => { if (paid) free(); else paid = true; show(); });
  // It starts with the two free seats side by side that are nearest the middle, a few rows back.
  const pairs = seats.map((s, i) => [s, seats[i + 1]]).filter(([p, q]) => q && p.row === Math.floor(rows / 3) + 1 && q.row === p.row && !p.taken && !q.taken);
  const middle = pairs.sort(([p], [q]) => Math.abs(p.cx + pitch / 2 - 300) - Math.abs(q.cx + pitch / 2 - 300))[0];
  middle.forEach((s) => { s.on = true; });
  focus(middle[0]);
  show();
}

/* 3: a sky app on two phones that stay in step. The sun's height is worked out for Dubai today. */
const SKIES = [
  [-18, '#050a1b', '#0a1430', '#16264a', '#050a18'], [-9, '#0f2047', '#2a4273', '#8c6a72', '#0c1a35'], [-3, '#1f4279', '#6f86a8', '#f59a62', '#1c3454'],
  [3, '#2a5f9e', '#8fb0c6', '#ffc27e', '#27506f'], [14, '#2469b3', '#6fb0e0', '#d5e8ee', '#1d5a86'], [50, '#1a61b4', '#4b9cdd', '#b5dbf1', '#13578c'],
];
function sky(box) {
  const t = JSON.parse(box.dataset.sky), sliders = $$('input', box);
  const rad = Math.PI / 180, now = new Date(Date.now() + 4 * 36e5);
  const day = (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
  function height(min) {
    const g = 2 * Math.PI / 365 * (day - 1 + (min / 60 - 16) / 24);
    const late = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const lean = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const turn = ((min + late + 4 * 55.27 - 240) / 4 - 180) * rad, lat = 25.2 * rad;
    return Math.asin(Math.sin(lat) * Math.sin(lean) + Math.cos(lat) * Math.cos(lean) * Math.cos(turn)) / rad;
  }
  const heights = Array.from({ length: 1440 }, (_, m) => height(m)), top = Math.max(...heights);
  const up = heights.findIndex((h) => h > -0.833), down = heights.lastIndexOf(heights.filter((h) => h > -0.833).at(-1));
  const clock = (m) => new Intl.DateTimeFormat(t.lang, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(m * 6e4));
  // Where the sun is drawn: across by time, up by height, with the sea's edge at 72%.
  const y = (m) => 72 - (heights[m] > 0 ? 30 * heights[m] / top : 5 * Math.max(-1, heights[m] / 6));
  const line = Array.from({ length: 97 }, (_, i) => Math.min(1439, i * 15)).map((m, i) => `${i ? 'L' : 'M'}${(m / 14.39).toFixed(2)} ${y(m).toFixed(2)}`).join('');
  const mix = (a, b, k) => `rgb(${[1, 3, 5].map((i) => { const p = parseInt(a.slice(i, i + 2), 16); return Math.round(p + (parseInt(b.slice(i, i + 2), 16) - p) * k); })})`;
  function set(m) {
    const h = heights[m], n = clamp(SKIES.findIndex((s) => s[0] > h), 0, 5) || (h > 14 ? 5 : 1), a = SKIES[n - 1], b = SKIES[n], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    ['--a', '--b', '--c', '--s'].forEach((name, i) => box.style.setProperty(name, mix(a[i + 1], b[i + 1], k)));
    box.style.setProperty('--x', m / 1439);
    box.style.setProperty('--y', `${y(m)}%`);
    box.style.setProperty('--night', clamp((-h - 4) / 10, 0, 1));
    box.style.setProperty('--low', clamp(1 - Math.abs(h - 2) / 16, 0, 1));
    box.style.setProperty('--sun', mix('#ff9a4a', '#fffbe6', clamp(h / 18, 0, 1)));
    const name = h > 8 ? t.day : h > -0.833 ? t.golden : h > -14 ? (m < 720 ? t.dawn : t.dusk) : t.night;
    $$('.clock', box).forEach((c) => { c.children[1].textContent = clock(m); c.children[2].textContent = name; });
    sliders.forEach((s) => { s.value = m; s.setAttribute('aria-valuetext', `${clock(m)}, ${name}`); });
  }
  $$('path', box).forEach((p) => p.setAttribute('d', line));
  $$('.times', box).forEach((p) => { const [a, b] = $$('b', p); a.textContent = clock(up); b.textContent = clock(down); });
  let from = down - 26, run = 0;
  function glide(to) {
    const start = performance.now(), begin = from, id = ++run;
    if (!moving()) { set(from = to); return; }
    const step = (time) => {
      if (id !== run) return;
      const k = clamp((time - start) / 1100, 0, 1);
      set(from = Math.round(begin + (to - begin) * (1 - (1 - k) ** 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  sliders.forEach((s) => s.addEventListener('input', () => { run++; set(from = +s.value); }));
  $$('button', box).forEach((b) => b.addEventListener('click', () => { const n = new Date(Date.now() + 4 * 36e5); glide(n.getUTCHours() * 60 + n.getUTCMinutes()); }));
  set(from);
}

/* 4: a neural network that reads a drawn number, on the visitor's own device. */
const STROKES = [
  ['M52 20C28 20 24 80 50 81C78 82 78 20 52 20'], ['M40 32L54 20L53 82'], ['M30 36C32 14 70 16 66 40C63 56 40 66 28 80C42 78 58 80 74 79'], ['M32 24C48 14 70 22 62 38C58 46 48 48 44 48C66 46 74 62 62 74C52 84 36 82 28 74'],
  ['M36 20C34 34 32 44 28 54L74 53', 'M60 24C60 46 58 66 57 84'], ['M68 21L38 22L35 46C56 38 74 48 68 66C63 82 42 84 30 75'], ['M62 18C42 28 30 50 33 68C37 86 66 84 67 66C67 50 44 48 34 64'], ['M28 24C44 25 58 24 72 22C62 42 52 62 46 84'],
  ['M64 28C52 14 32 24 38 38C44 50 66 54 65 70C63 86 34 86 35 69C36 54 62 48 65 32'], ['M64 32C56 16 34 22 34 38C35 54 60 52 65 34C66 52 62 70 54 84'],
];
async function reader(box) {
  const t = JSON.parse(box.dataset.reader), pad = $('.pad', box), canvas = $('canvas', box), ink = canvas.getContext('2d'), [big, sure] = $('.guess p', box).children, bars = $$('li', box), [draw, clear] = $$('button', box);
  const { hidden, scale, weights } = await import('./vendor/digits.js');
  const bytes = Int8Array.from(atob(weights), (c) => c.charCodeAt(0));
  let read = 0;
  const [w1, b1, w2, b2] = [784 * hidden, hidden, hidden * 10, 10].map((n, i) => Float32Array.from(bytes.subarray(read, read += n), (v) => v * scale[i]));
  let lines = [], run = 0;

  // The network was taught with digits 20 pixels tall, centred by weight in a 28 pixel square.
  const small = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  small.canvas.width = small.canvas.height = 28;
  function trace(c, k, dx, dy, width) {
    c.lineWidth = width;
    c.lineCap = c.lineJoin = 'round';
    for (const l of lines) {
      c.beginPath();
      l.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * k + dx, y * k + dy));
      if (l.length === 1) c.lineTo(l[0][0] * k + dx + 0.01, l[0][1] * k + dy);
      c.stroke();
    }
  }
  function think() {
    const all = lines.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = 18 / Math.max(x1 - x0, y1 - y0, 0.12);
    const shot = (dx, dy) => {
      small.clearRect(0, 0, 28, 28);
      trace(small, k, dx, dy, 2.3);
      const px = small.getImageData(0, 0, 28, 28).data;
      return Float32Array.from({ length: 784 }, (_, i) => px[i * 4 + 3] / 255);
    };
    let dx = 14 - k * (x0 + x1) / 2, dy = 14 - k * (y0 + y1) / 2, img = shot(dx, dy), mass = 0, mx = 0, my = 0;
    img.forEach((v, i) => { mass += v; mx += v * (i % 28); my += v * Math.floor(i / 28); });
    img = shot(dx + 13.5 - mx / mass, dy + 13.5 - my / mass);
    const mid = b1.slice(), out = b2.slice();
    for (let i = 0; i < 784; i++) if (img[i]) for (let j = 0; j < hidden; j++) mid[j] += img[i] * w1[i * hidden + j];
    for (let j = 0; j < hidden; j++) if (mid[j] > 0) for (let o = 0; o < 10; o++) out[o] += mid[j] * w2[j * 10 + o];
    const most = Math.max(...out), e = out.map((v) => Math.exp(v - most)), sum = e.reduce((p, q) => p + q);
    return [...e].map((v) => v / sum);
  }
  function show() {
    const size = canvas.width / canvas.height;
    ink.clearRect(0, 0, canvas.width, canvas.height);
    ink.strokeStyle = '#15140f';
    trace(ink, canvas.height, 0, 0, canvas.height * 0.075);
    const p = lines.length && size ? think() : Array(10).fill(0), best = p.indexOf(Math.max(...p)), good = p[best] > 0.5;
    bars.forEach((b, i) => { b.style.setProperty('--p', p[i].toFixed(3)); b.classList.toggle('best', good && i === best); });
    big.textContent = good ? best : '?';
    sure.textContent = good ? t.sure.replace('{n}', Math.min(99, Math.round(p[best] * 100))) : t.unsure;
  }
  const wipe = () => { run++; lines = []; show(); };
  let next = 3;
  async function demo() {
    wipe();
    const id = run, shift = (canvas.width / canvas.height - 1) / 2;
    for (const d of STROKES[next]) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      const long = path.getTotalLength(), l = [];
      lines.push(l);
      for (let s = 0; s <= long; s += 1.5) {
        const p = path.getPointAtLength(s);
        l.push([p.x / 100 + shift, p.y / 100]);
        if (moving() && l.length % 3 === 0) { show(); await new Promise(requestAnimationFrame); }
        if (id !== run) return;
      }
    }
    show();
    next = (next + 7) % 10;
  }
  const where = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.height, (e.clientY - r.top) / r.height]; };
  let pen = null, shown = false, late = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!shown) { lines = []; shown = true; }
    run++;
    canvas.setPointerCapture(e.pointerId);
    pad.classList.add('mine');
    lines.push(pen = [where(e)]);
    show();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pen) return;
    pen.push(where(e));
    cancelAnimationFrame(late);
    late = requestAnimationFrame(show);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => canvas.addEventListener(n, () => { pen = null; }));
  draw.addEventListener('click', () => { shown = false; pad.classList.remove('mine'); demo(); });
  clear.addEventListener('click', () => { shown = true; pad.classList.remove('mine'); wipe(); });
  const fit = () => { if (!canvas.clientWidth) return; const k = Math.min(2, devicePixelRatio || 1); canvas.width = canvas.clientWidth * k; canvas.height = canvas.clientHeight * k; show(); };
  new ResizeObserver(fit).observe(canvas);
  fit();
  demo();
}

/* Skills: pieces with weight that can be picked up and thrown. */
async function skills(list) {
  if (!moving()) return;
  await new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = list.dataset.throw;
    s.onload = ok;
    s.onerror = no;
    document.head.append(s);
  });
  const { Engine, Bodies, Body, Composite, Constraint, Query } = window.Matter;
  const items = $$('li', list);
  let engine, pieces, visible = true, running = false, wide = 0, held = null;

  function build() {
    list.classList.remove('loose');
    const sizes = items.map((el) => { el.style.transform = ''; return [el.offsetWidth, el.offsetHeight]; });
    list.classList.add('loose');
    const W = wide = list.clientWidth, H = list.clientHeight;
    engine = Engine.create({ gravity: { y: 1 }, enableSleeping: true });
    const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true });
    pieces = items.map((el, i) => {
      const [w, h] = sizes[i];
      const x = clamp(((i * 0.37 + 0.12) % 1) * W, w / 2 + 4, W - w / 2 - 4);
      return Object.assign(Bodies.rectangle(x, -40 - i * 55, w, h, { chamfer: { radius: Math.min(h / 2 - 1, 20) }, angle: (i % 5 - 2) * 0.18, restitution: 0.35, friction: 0.35 }), { el, w, h });
    });
    Composite.add(engine.world, [wall(W / 2, H + 50, W * 3, 100), wall(-50, H / 2 - 1000, 100, H + 3000), wall(W + 50, H / 2 - 1000, 100, H + 3000), ...pieces]);
    held = null;
  }
  function frame() {
    if (!visible || !moving()) { running = false; return; }
    Engine.update(engine, 1000 / 60);
    for (const p of pieces) p.el.style.transform = `translate(${(p.position.x - p.w / 2).toFixed(1)}px,${(p.position.y - p.h / 2).toFixed(1)}px) rotate(${p.angle.toFixed(3)}rad)`;
    if (!held && pieces.every((p) => p.isSleeping)) { running = false; return; }
    requestAnimationFrame(frame);
  }
  const run = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
  const where = (e) => { const r = list.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  list.addEventListener('pointerdown', (e) => {
    const p = where(e);
    pieces.forEach((b) => b.isSleeping && Matter.Sleeping.set(b, false));
    const body = Query.point(pieces, p)[0];
    if (!body) pieces.forEach((b) => Body.setVelocity(b, { x: (b.position.x - p.x) / 40, y: -9 - (b.id % 5) }));
    else {
      list.setPointerCapture(e.pointerId);
      const c = Math.cos(-body.angle), s = Math.sin(-body.angle), dx = p.x - body.position.x, dy = p.y - body.position.y;
      held = Constraint.create({ pointA: p, bodyB: body, pointB: { x: dx * c - dy * s, y: dx * s + dy * c }, length: 0, stiffness: 0.12, damping: 0.1 });
      held.angleB = body.angle;
      held.pointB = { x: dx, y: dy };
      Composite.add(engine.world, held);
    }
    run();
  });
  list.addEventListener('pointermove', (e) => {
    if (!held) return;
    const p = where(e);
    held.pointA = { x: clamp(p.x, 0, wide), y: Math.min(p.y, list.clientHeight) };
  });
  const drop = () => { if (held) { Composite.remove(engine.world, held); held = null; } };
  list.addEventListener('pointerup', drop);
  list.addEventListener('pointercancel', drop);

  build();
  run();
  new ResizeObserver(() => { if (Math.abs(list.clientWidth - wide) > 1) { build(); run(); } }).observe(list);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(list);
  document.addEventListener('look', () => { if (moving()) { build(); run(); } else { list.classList.remove('loose'); items.forEach((el) => { el.style.transform = ''; }); } });
}

/* The panel that restyles the whole site, and the light and dark switch in the header. */
function restyle(form, theme) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('look2')) || {}; } catch { /* private mode */ }
  const f = form.elements;
  function fill() {
    f.accent.value = saved.accent ?? f.accent[0].value;
    f.round.value = saved.round ?? 1.3;
    f.weight.value = saved.weight ?? 800;
    theme.setAttribute('aria-checked', Boolean(saved.dark));
    f.motion.checked = moving();
  }
  function apply() {
    window.look(saved);
    try { localStorage.setItem('look2', JSON.stringify(saved)); } catch { /* private mode */ }
    document.dispatchEvent(new Event('look'));
  }
  // A new colour spreads out from the place that was clicked.
  function spread(el) {
    if (!moving() || !document.startViewTransition) return apply();
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.classList.add('spreading');
    const t = document.startViewTransition(apply);
    t.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    t.finished.finally(() => root.classList.remove('spreading'));
  }
  form.addEventListener('input', ({ target: i }) => {
    saved[i.name] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value;
    if (i.name === 'accent') spread(i.closest('label')); else apply();
  });
  form.addEventListener('reset', (e) => { e.preventDefault(); saved = saved.dark ? { dark: true } : {}; spread(e.target); fill(); });
  theme.addEventListener('click', () => { saved.dark = !saved.dark; spread(theme); fill(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  fill();
}

/* Small things. */
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !moving() || !mouse.matches) return;
  const b = e.target.closest?.('.btn');
  if (!b) return;
  const r = b.getBoundingClientRect();
  b.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.12}px ${(e.clientY - r.top - r.height / 2) * 0.2}px`;
  b.addEventListener('pointerleave', () => { b.style.translate = ''; }, { once: true });
});
$$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const text = b.textContent;
  if (text === b.dataset.copy) return;
  try { await navigator.clipboard.writeText(text); } catch { return; }
  const was = [...b.childNodes];
  b.style.minWidth = `${b.offsetWidth}px`;
  b.textContent = b.dataset.copy;
  await wait(1400);
  b.replaceChildren(...was);
}));
$$('.case-picture video').forEach((v) => new IntersectionObserver(([e]) => {
  if (e.isIntersecting && moving()) v.play().catch(() => {}); else v.pause();
}, { threshold: 0.2 }).observe(v));

$$('[data-shop]').forEach((b) => once(b, shop, 0.15));
$$('.portrait').forEach(portrait);
$$('[data-throw]').forEach((l) => once(l, (el) => skills(el).catch(() => {}), 0.2));
$$('[role=tablist]').forEach(tabs);
$$('[data-hall]').forEach(hall);
$$('[data-sky]').forEach(sky);
$$('[data-reader]').forEach((b) => once(b, (el) => reader(el).catch(() => el.classList.add('flat')), 0.2));
restyle($('#look'), $('.theme'));
// The header marks the section in the middle of the screen, and only that one. My own tools counts as Projects.
const links = $$('.links a'), views = $('.hero') ? links.map((a) => $(a.hash)) : [];
function mark() {
  const here = views.filter((v) => v.getBoundingClientRect().top <= innerHeight / 2).at(-1)?.id;
  links.forEach((a) => { if (a.hash === `#${here}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}
let due = 0;
addEventListener('scroll', () => { cancelAnimationFrame(due); due = requestAnimationFrame(mark); }, { passive: true });
mark();
addEventListener('scroll', () => $('.restyle').classList.toggle('small', scrollY > 300), { passive: true });
document.fonts.ready.then(() => $$('[data-kinetic]').forEach(kinetic));
