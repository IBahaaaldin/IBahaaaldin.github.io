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
  const narrow = matchMedia('(max-width:620px)').matches;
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

/* 3: a food ordering app. Three phones show the menu, the dish and the bag, and they share one state. */
const DISHES = [ // picture, price, minutes, calories, colour, and the menu tabs it is in
  ['poke', 48, 25, 620, '#ff9f80', [0, 1]], ['grill', 56, 30, 740, '#f3c552', [0, 2]], ['pasta', 52, 25, 810, '#f4694a', [0, 2]], ['acai', 38, 15, 430, '#c388c9', [0, 1, 3]],
  ['falafel', 36, 20, 560, '#a99bf0', [1]], ['curry', 54, 30, 680, '#9ccb6b', [1, 2]], ['pizza', 45, 20, 890, '#ffb45c', [2]], ['kunafa', 32, 15, 510, '#7fd0b4', [3]],
];
const ICON = {
  bag: '<path d="M5 8h14l1 13H4L5 8Zm3.5 3V6.500a3.5 3.5 0 0 1 7 0V11"/>', back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  heart: '<path d="M12 20S4 15 4 9.300A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.300C20 15 12 20 12 20Z"/>', plus: '<path d="M12 5.500v13M5.5 12h13"/>', minus: '<path d="M5.5 12h13"/>', pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Zm0-8.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/>',
};
const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const ROUTE = 'M34 206V150Q34 142 42 142H92Q100 142 100 134V92Q100 84 108 84H152Q160 84 160 76V44';
function food(box) {
  const t = JSON.parse(box.dataset.food), row = $('.phones', box), phones = $$('.phone', box), [menu, dish, bag] = $$('.screen', box);
  const money = (n) => t.currency.replace('{n}', n), price = (d, size) => DISHES[d][1] + (size ? 12 : 0), photo = (d) => `<img src="${t.img}dish-${DISHES[d][0]}.webp" width="480" height="480" alt="">`;
  const items = new Map([['0-0', 1], ['4-0', 2], ['3-1', 1]]), liked = new Set([2]);
  let cat = 0, now = 2, size = 0, count = 1, ride = 0;
  const pieces = () => [...items.values()].reduce((a, b) => a + b, 0), sum = () => [...items].reduce((a, [k, n]) => a + n * price(...k.split('-').map(Number)), 0);
  const badge = () => `<button type="button" class="round" data-do="go" data-to="2" aria-label="${t.bag}, ${pieces()}">${icon('bag')}<b class="count">${pieces()}</b></button>`;
  const stepper = (n, key) => `<span class="step"><button type="button" data-do="less" data-key="${key}" aria-label="${t.less}">${icon('minus')}</button><output>${n}</output><button type="button" data-do="more" data-key="${key}" aria-label="${t.more}">${icon('plus')}</button></span>`;

  // On a small screen one phone is in the middle, and this brings another one there. On a wide one it nudges the phone.
  function go(i, quiet) {
    row.style.setProperty('--at', i);
    phones.forEach((p, n) => p.classList.toggle('on', n === i));
    if (!quiet && moving()) phones[i].animate([{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], { duration: 320, easing: 'ease-out' });
  }
  function drawMenu() {
    const list = DISHES.map((_, i) => i).filter((i) => DISHES[i][5].includes(cat));
    menu.innerHTML = `<div class="top"><p>${icon('pin')}<span>${t.to}<b>${t.place}</b></span></p>${badge()}</div><p class="big">${t.title}</p>
      <div class="chips">${t.cats.map((c, i) => `<button type="button" data-do="cat" data-n="${i}" aria-pressed="${i === cat}">${c}</button>`).join('')}</div>
      <div class="cards${list.length < 3 ? ' few' : ''}">${list.map((i) => `<div class="card${i === now ? ' on' : ''}" style="--c:${DISHES[i][4]}"><button type="button" data-do="pick" data-n="${i}">${photo(i)}<b>${t.dishes[i][0]}</b></button><p>${money(DISHES[i][1])}</p><button type="button" class="plus" data-do="quick" data-n="${i}" aria-label="${t.add}: ${t.dishes[i][0]}">${icon('plus')}</button></div>`).join('')}</div>`;
  }
  function drawDish() {
    const [, , min, kcal, c] = DISHES[now];
    dish.style.setProperty('--c', c);
    dish.innerHTML = `<div class="plate"><div class="top"><button type="button" class="round" data-do="go" data-to="0" aria-label="${t.back}">${icon('back')}</button><button type="button" class="round heart" data-do="like" aria-pressed="${liked.has(now)}" aria-label="${t.save}">${icon('heart')}</button></div>${photo(now)}</div>
      <div class="sheet"><p class="big">${t.dishes[now][0]}</p><p class="facts"><span>${t.min.replace('{n}', min)}</span><span>${t.kcal.replace('{n}', kcal)}</span></p><p class="about">${t.dishes[now][1]}</p>
      <div class="sizes" role="group" aria-label="${t.size}">${t.sizes.map((s, i) => `<button type="button" data-do="size" data-n="${i}" aria-pressed="${i === size}">${s}</button>`).join('')}</div>
      <div class="buy">${stepper(count, '')}<button type="button" class="main" data-do="add"><span>${t.add}</span><b>${money(count * price(now, size))}</b></button></div></div>`;
  }
  function drawBag() {
    ride++;
    bag.innerHTML = `<div class="top"><button type="button" class="round" data-do="go" data-to="0" aria-label="${t.back}">${icon('back')}</button><p class="title">${t.bag}</p><span class="round"></span></div>
      <ul class="lines">${[...items].map(([k, n]) => { const [i, s] = k.split('-').map(Number); return `<li style="--c:${DISHES[i][4]}">${photo(i)}<div><b>${t.dishes[i][0]}</b><span>${s ? `${t.sizes[1]}, ` : ''}${money(price(i, s) * n)}</span></div>${stepper(n, k)}</li>`; }).join('') || `<li class="none">${t.empty}</li>`}</ul>
      <dl><div><dt>${t.delivery}</dt><dd>${money(items.size ? 8 : 0)}</dd></div><div><dt>${t.total}</dt><dd>${money(items.size ? sum() + 8 : 0)}</dd></div></dl><button type="button" class="main" data-do="order"${items.size ? '' : ' disabled'}>${t.order}</button>`;
  }
  function track() {
    bag.innerHTML = `<div class="map"><svg viewBox="0 0 200 230" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${t.map}"><path class="water" d="M200 120C176 126 168 146 142 152S116 186 92 190 74 214 70 230H200Z"/><path class="park" d="M8 10H78V66H8ZM116 100H146V124H116Z"/><path class="road" d="M0 142H92M34 0V230M100 0V150M0 84H200M160 0V118M34 28H200M130 28V84"/><path class="route" d="${ROUTE}"/><path class="done" d="${ROUTE}"/><circle class="home" cx="160" cy="44" r="9"/><g class="rider"><circle r="11"/><path d="M-5 3.500h9.500L6-3.500H3M-5 3.500V-1h5"/><circle class="wheel" cx="-4" cy="4.5" r="1.8"/><circle class="wheel" cx="5" cy="4.5" r="1.8"/></g></svg></div>
      <div class="sheet"><p class="soft"></p><p class="big" aria-live="polite"></p><ol class="stages">${t.steps.map((s) => `<li>${s}</li>`).join('')}</ol><button type="button" class="main" data-do="again">${t.again}</button></div>`;
    const id = ++ride, path = $('.route', bag), done = $('.done', bag), rider = $('.rider', bag), long = path.getTotalLength(), [soft, big] = $$('.sheet p', bag), stages = $$('.stages li', bag), start = performance.now();
    let said = -1;
    const frame = (time) => {
      if (id !== ride) return;
      const s = moving() ? Math.max(0, time - start) / 1000 : 99, k = clamp((s - 1.6) / 11, 0, 1), at = path.getPointAtLength(k * long), left = Math.ceil(22 * (1 - k)), stage = k === 0 ? 0 : k < 1 ? 1 : 2;
      rider.setAttribute('transform', `translate(${at.x} ${at.y})`);
      done.style.strokeDasharray = `${k * long} ${long}`;
      if (left !== said) { said = left; soft.textContent = stage < 2 ? t.arrives : t.steps[2]; big.textContent = stage < 2 ? t.min.replace('{n}', left) : t.enjoy; }
      stages.forEach((l, i) => l.classList.toggle('on', i <= stage));
      if (k < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  function put(key, n) {
    items.set(key, Math.min(9, (items.get(key) || 0) + n));
    drawBag();
    const spin = $(`[data-key="${key}"]`, bag)?.closest('li');
    if (spin && moving()) spin.animate([{ background: 'color-mix(in srgb,var(--c) 45%,#fff)' }, {}], 700);
    spin?.scrollIntoView?.({ block: 'nearest', container: 'nearest' });
    $$('.count', box).forEach((c) => { c.textContent = pieces(); if (moving()) c.animate([{ scale: 1.6 }, { scale: 1 }], { duration: 350, easing: 'cubic-bezier(.3,1.45,.45,1)' }); });
  }
  const acts = {
    go: (b) => go(+b.dataset.to),
    cat: (b) => { cat = +b.dataset.n; drawMenu(); },
    pick: (b) => {
      now = +b.dataset.n; size = 0; count = 1;
      drawMenu(); drawDish(); go(1);
      if (moving()) $('.plate img', dish).animate([{ transform: 'rotate(-50deg) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.3,1.3,.45,1)' });
    },
    quick: (b) => put(`${b.dataset.n}-0`, 1),
    like: () => { liked[liked.has(now) ? 'delete' : 'add'](now); drawDish(); },
    size: (b) => { size = +b.dataset.n; drawDish(); },
    add: () => { put(`${now}-${size}`, count); count = 1; drawDish(); go(2); },
    more: (b) => step(b.dataset.key, 1),
    less: (b) => step(b.dataset.key, -1),
    order: () => { track(); go(2, true); },
    again: () => { items.clear(); drawBag(); drawMenu(); go(0); },
  };
  function step(key, by) {
    if (!key) { count = clamp(count + by, 1, 9); drawDish(); return; }
    const n = Math.min(9, items.get(key) + by);
    if (n) items.set(key, n); else items.delete(key);
    drawBag(); drawMenu();
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]'), phone = e.target.closest('.phone');
    if (phone && row.classList.contains('one') && !phone.classList.contains('on')) { go(phones.indexOf(phone)); return; }
    if (!b) return;
    const same = ['do', 'n', 'key'].filter((k) => b.dataset[k] !== undefined).map((k) => `[data-${k}="${b.dataset[k]}"]`).join('');
    acts[b.dataset.do](b);
    // The screen was drawn again, so give the keyboard its place back.
    if (!b.isConnected) ($(same, phone) || $('button', phone))?.focus({ preventScroll: true });
  });
  box.addEventListener('focusin', (e) => { const i = phones.indexOf(e.target.closest('.phone')); if (i >= 0 && row.classList.contains('one') && e.target.matches(':focus-visible')) go(i, true); });
  // One phone at a time can also be swiped. The phones follow the finger, then settle on the nearest one.
  let from = null, dragged = false;
  const at = () => phones.findIndex((p) => p.classList.contains('on')), way = root.dir === 'rtl' ? -1 : 1;
  row.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (e.isPrimary && e.button === 0 && row.classList.contains('one')) from = { x: e.clientX, y: e.clientY, when: e.timeStamp };
  });
  row.addEventListener('pointermove', (e) => {
    if (!from || !e.isPrimary) return;
    const x = e.clientX - from.x;
    if (!dragged) {
      if (Math.abs(x) < 8 || Math.abs(x) < Math.abs(e.clientY - from.y)) return;
      dragged = true;
      row.setPointerCapture(e.pointerId);
      row.classList.add('drag');
    }
    const end = !phones[at() - Math.sign(x) * way];
    row.style.setProperty('--drag', `${end ? x * 0.25 : x}px`);
  });
  const settle = (e) => {
    if (from && dragged) {
      const x = e.clientX - from.x, fast = Math.abs(x) / Math.max(1, e.timeStamp - from.when) > 0.4;
      const next = clamp(at() - (e.type === 'pointerup' && (fast || Math.abs(x) > 60) ? Math.sign(x) * way : 0), 0, phones.length - 1);
      row.classList.remove('drag');
      row.style.removeProperty('--drag');
      go(next, true);
    }
    from = null;
  };
  ['pointerup', 'pointercancel'].forEach((n) => row.addEventListener(n, settle));
  // Letting go after a swipe is not a tap on what is under the finger.
  box.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
  new ResizeObserver(() => row.classList.toggle('one', getComputedStyle(row).getPropertyValue('--one').trim() === '1')).observe(box);
  drawMenu(); drawDish(); drawBag(); go(0, true);
}

/* 4: a neural network that names a drawing, on the visitor's own device. */
async function doodle(box) {
  const t = JSON.parse(box.dataset.doodle), pad = $('.pad', box), canvas = $('canvas', box), ink = canvas.getContext('2d'), [big, sure] = $('.guess p', box).children, bars = $$('li', box), [draw, clear] = $$('button', box);
  const { names, sizes, scale, weights, samples } = await import('./vendor/doodles.js');
  const bytes = Int8Array.from(atob(weights), (c) => c.charCodeAt(0));
  let read = 0, last = 1;
  const take = (n, i) => Float32Array.from(bytes.subarray(read, read += n), (v) => v * scale[i]);
  const layers = sizes.map((s, i) => { const w = take(9 * last * s, 2 * i), b = take(s, 2 * i + 1); last = s; return [w, b, s]; });
  const w = take(9 * last * names.length, 6), b = take(names.length, 7);
  let lines = [], run = 0;

  // The network was taught with whole drawings, fitted and centred in a 28 pixel square.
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
  // One layer: every 3 by 3 patch times the weights, then the strongest of each 2 by 2.
  function layer(a, side, from, [w, b, to]) {
    const half = side >> 1, out = new Float32Array(half * half * to), sum = new Float32Array(to);
    for (let y = 0; y < half * 2; y++) for (let x = 0; x < half * 2; x++) {
      sum.set(b);
      for (let i = 0; i < 9; i++) {
        const v = y + (i / 3 | 0) - 1, u = x + i % 3 - 1;
        if (v < 0 || u < 0 || v >= side || u >= side) continue;
        for (let f = 0; f < from; f++) {
          const p = a[(v * side + u) * from + f];
          if (p) for (let o = 0, at = (i * from + f) * to; o < to; o++) sum[o] += p * w[at + o];
        }
      }
      const at = ((y >> 1) * half + (x >> 1)) * to;
      for (let o = 0; o < to; o++) if (sum[o] > out[at + o]) out[at + o] = sum[o];
    }
    return out;
  }
  function think() {
    const all = lines.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = 23.5 / Math.max(x1 - x0, y1 - y0, 0.12);
    small.clearRect(0, 0, 28, 28);
    trace(small, k, 14 - k * (x0 + x1) / 2, 14 - k * (y0 + y1) / 2, 1.5);
    const px = small.getImageData(0, 0, 28, 28).data;
    let a = Float32Array.from({ length: 784 }, (_, i) => px[i * 4 + 3] / 255), side = 28, from = 1;
    for (const l of layers) { a = layer(a, side, from, l); side >>= 1; from = l[2]; }
    const out = b.slice();
    a.forEach((v, i) => { if (v) for (let o = 0; o < out.length; o++) out[o] += v * w[i * out.length + o]; });
    const most = Math.max(...out), e = out.map((v) => Math.exp((v - most) * 1.3)), total = e.reduce((p, q) => p + q);
    return [...e].map((v) => v / total);
  }
  function paint() {
    ink.clearRect(0, 0, canvas.width, canvas.height);
    ink.strokeStyle = '#15140f';
    trace(ink, canvas.height, 0, 0, canvas.height * 0.022);
  }
  function show() {
    paint();
    const p = lines.length && canvas.height ? think() : [], best = p.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]), good = best[0]?.[0] > 0.45, scribble = good && best[0][1] === names.length - 1;
    big.textContent = good ? t.things[best[0][1]] : '?';
    sure.textContent = !best.length ? t.start : !good ? t.unsure : scribble ? t.scribble : t.sure.replace('{n}', Math.min(99, Math.round(best[0][0] * 100)));
    box.classList.toggle('idle', !best.length);
    bars.forEach((b, i) => { b.firstChild.textContent = best.length ? t.things[best[i][1]] : ''; b.style.setProperty('--p', (best[i]?.[0] || 0).toFixed(3)); });
  }
  const wipe = () => { run++; lines = []; show(); };
  let next = 0;
  async function demo() {
    wipe();
    const id = run, shape = samples[next], wide = canvas.width / canvas.height;
    next = (next + 1) % samples.length;
    const xs = shape.flatMap((l) => l.filter((_, i) => i % 2 === 0)), ys = shape.flatMap((l) => l.filter((_, i) => i % 2)), w = Math.max(...xs), h = Math.max(...ys), k = Math.min(0.72 * wide / w, 0.66 / h);
    let drawn = 0;
    for (const flat of shape) {
      const l = [];
      lines.push(l);
      for (let i = 0; i < flat.length; i += 2) {
        const to = [(flat[i] - w / 2) * k + wide / 2, (flat[i + 1] - h / 2) * k + 0.43], from = l.at(-1) || to, far = Math.hypot(to[0] - from[0], to[1] - from[1]), parts = Math.max(1, Math.ceil(far / 0.03));
        for (let q = 1; q <= parts; q++) {
          l.push([from[0] + (to[0] - from[0]) * q / parts, from[1] + (to[1] - from[1]) * q / parts]);
          if (moving() && ++drawn % 2 === 0) { if (drawn % 12 === 0) show(); else paint(); await new Promise(requestAnimationFrame); }
          if (id !== run) return;
        }
      }
    }
    show();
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

/* The menu on phones and tablets. */
function menu(button, bar) {
  const open = (on) => { bar.classList.toggle('open', on); button.setAttribute('aria-expanded', on); };
  button.addEventListener('click', () => open(!bar.classList.contains('open')));
  $$('.links :is(a,button)', bar).forEach((a) => a.addEventListener('click', () => open(false)));
  document.addEventListener('pointerdown', (e) => { if (!bar.contains(e.target)) open(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar.classList.contains('open')) { open(false); button.focus(); } });
}
menu($('.menu'), $('.bar'));

/* Small things. */
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || !moving() || !mouse.matches) return;
  const b = e.target.closest?.('.btn');
  if (!b) return;
  // At most 8px, so a wide button can't slide off the edge of a phone.
  const r = b.getBoundingClientRect(), pull = (v) => clamp(v, -8, 8);
  b.style.translate = `${pull((e.clientX - r.left - r.width / 2) * 0.12)}px ${pull((e.clientY - r.top - r.height / 2) * 0.2)}px`;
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
// The loop on a project page plays while it can be seen, until the visitor pauses it.
$$('.case-picture video').forEach((v) => {
  const b = v.nextElementSibling;
  let stopped = !moving() || navigator.connection?.saveData;
  const show = () => { b.classList.toggle('on', !v.paused); b.setAttribute('aria-label', v.paused ? b.dataset.play : b.dataset.pause); };
  const start = () => v.play().catch(() => {});
  v.addEventListener('play', show);
  v.addEventListener('pause', show);
  b.addEventListener('click', () => { stopped = !v.paused; if (stopped) v.pause(); else start(); });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) v.pause(); else if (!stopped) start(); }, { threshold: 0.2 }).observe(v);
});

$$('[data-shop]').forEach((b) => once(b, shop, 0.15));
$$('.portrait').forEach(portrait);
$$('[data-throw]').forEach((l) => once(l, (el) => skills(el).catch(() => {}), 0.2));
$$('[role=tablist]').forEach(tabs);
$$('[data-hall]').forEach(hall);
$$('[data-food]').forEach(food);
$$('[data-doodle]').forEach((b) => once(b, (el) => doodle(el).catch(() => el.classList.add('flat')), 0.2));
restyle($('#look'), $('.theme'));
// The header marks the section in the middle of the screen, and only that one. My own tools counts as Projects.
const links = $$('.links a'), views = $('.hero') ? links.map((a) => $(a.hash)) : [];
function mark() {
  const here = views.filter((v) => v.getBoundingClientRect().top <= innerHeight / 2).at(-1)?.id;
  links.forEach((a) => { if (a.hash === `#${here}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  const on = links.find((a) => a.hash === `#${here}`);
  if (!on) return;
  on.parentNode.style.setProperty('--at', `${on.offsetLeft}px`);
  on.parentNode.style.setProperty('--wide', `${on.offsetWidth}px`);
}
let due = 0;
addEventListener('scroll', () => { cancelAnimationFrame(due); due = requestAnimationFrame(mark); }, { passive: true });
mark();
addEventListener('resize', mark);
document.fonts.ready.then(mark);
addEventListener('scroll', () => $('.restyle').classList.toggle('small', scrollY > 300), { passive: true });
document.fonts.ready.then(() => $$('[data-kinetic]').forEach(kinetic));
