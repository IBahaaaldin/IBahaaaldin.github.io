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

  const area = h.closest('header, footer');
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

/* What I do: tabs with working samples inside. */
function tabs(list) {
  const buttons = $$('[role=tab]', list), panels = buttons.map((b) => $(`#${b.getAttribute('aria-controls')}`));
  function pick(i, focus) {
    const swap = () => buttons.forEach((b, n) => {
      b.setAttribute('aria-selected', n === i);
      b.tabIndex = n === i ? 0 : -1;
      panels[n].hidden = n !== i;
    });
    swap();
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
  const canvas = $('canvas', box), light = $('.light input', box), buy = $('.shop-buy button', box), bag = $('output', box);
  let lamp = null;
  buy.addEventListener('click', () => {
    bag.textContent = +bag.textContent + 1;
    buy.textContent = buy.dataset.added;
    if (moving()) bag.animate([{ scale: 1.7 }, { scale: 1 }], { duration: 350, easing: 'cubic-bezier(.3,1.45,.45,1)' });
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

/* 2 and 3: one padel club. The platform and the phone app share these bookings. */
const HOURS = [16, 17, 18, 19, 20, 21, 22], COURTS = [1, 2, 3, 4], PRICE = 200;
const club = {
  list: [[1, 17, 2, 0, 1], [1, 20, 1, 1, 0], [2, 16, 1, 2, 1], [2, 19, 2, 3, 1], [3, 18, 1, 4, 0], [3, 20, 2, 5, 1], [4, 17, 1, 6, 1], [4, 21, 2, 7, 0]]
    .map(([court, hour, long, who, paid], id) => ({ id, court, hour, long, who, paid: Boolean(paid) })),
  next: 8,
  free(court, hour, long = 1, but) {
    return hour + long <= 23 && !this.list.some((b) => b !== but && b.court === court && hour < b.hour + b.long && b.hour < hour + long);
  },
  add(b) { const made = { id: this.next++, long: 1, paid: false, ...b }; this.list.push(made); this.tell(); return made; },
  tell() { document.dispatchEvent(new Event('club')); },
};
const clock = (h) => `${h}:00`;
const make = (tag, props, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };

function platform(box) {
  const t = JSON.parse(box.dataset.club), board = $('.board', box), info = $('.club-info', box);
  let chosen = null, fresh = null;
  const who = (b) => (b.app ? t.you : b.who === undefined ? t.guest : t.people[b.who]);
  const money = (n) => t.money.replace('#', n.toLocaleString('en'));
  const place = (b) => `${t.court} ${b.court}, ${clock(b.hour)}`;

  function move(b, court, hour) {
    if (!COURTS.includes(court) || hour < 16 || !club.free(court, hour, b.long, b)) return false;
    Object.assign(b, { court, hour });
    club.tell();
    return true;
  }
  function draw() {
    const focus = board.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    if (!club.list.includes(chosen)) chosen = null;
    const cells = [make('i')].concat(HOURS.map((h) => make('span', { textContent: clock(h) })));
    COURTS.forEach((c) => {
      cells.push(make('span', { textContent: `${t.court} ${c}` }));
      HOURS.forEach((h) => {
        const slot = make('button', { type: 'button', className: 'slot', disabled: !club.free(c, h), ariaLabel: `${t.book} ${t.court} ${c} ${t.at} ${clock(h)}` });
        slot.dataset.c = c;
        slot.dataset.h = h;
        slot.style.gridArea = `${c + 1}/${h - 14}`;
        slot.onclick = () => { chosen = fresh = club.add({ court: c, hour: h }); draw(); $(`[data-id="${chosen.id}"]`, board).focus({ preventScroll: true }); };
        cells.push(slot);
      });
    });
    club.list.forEach((b) => {
      const el = make('button', { type: 'button', className: `booking${b.paid ? ' paid' : ''}${b.app ? ' app' : ''}${b.id === fresh?.id ? ' new' : ''}`, ariaPressed: b === chosen }, make('b', { textContent: who(b) }), make('small', { textContent: b.paid ? t.paid : t.unpaid }));
      el.dataset.id = b.id;
      el.style.gridArea = `${b.court + 1}/${b.hour - 14}/auto/span ${b.long}`;
      el.setAttribute('aria-label', `${who(b)}, ${place(b)}, ${b.paid ? t.paid : t.unpaid}`);
      el.onclick = () => { chosen = b; draw(); };
      el.onkeydown = (e) => {
        const flip = root.dir === 'rtl' ? -1 : 1;
        const step = { ArrowLeft: [0, -flip], ArrowRight: [0, flip], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
        if (step) { e.preventDefault(); chosen = b; move(b, b.court + step[0], b.hour + step[1]); }
      };
      el.onpointerdown = (e) => { if (e.pointerType === 'mouse' && e.button === 0) drag(e, el, b); };
      cells.push(el);
    });
    board.replaceChildren(...cells);
    fresh = null;
    if (focus) $(`[data-id="${focus}"]`, board)?.focus({ preventScroll: true });

    const hours = club.list.reduce((n, b) => n + b.long, 0);
    const stats = { bookings: club.list.length, income: money(hours * PRICE), full: `${Math.round(hours / 28 * 100)}%` };
    for (const [k, v] of Object.entries(stats)) {
      const el = $(`[data-stat=${k}]`, box);
      if (el.textContent && el.textContent !== String(v) && moving()) el.animate([{ opacity: 0, transform: 'translateY(.5em)' }, { opacity: 1, transform: 'none' }], 260);
      el.textContent = v;
    }
    if (!chosen) return info.replaceChildren(make('p', { textContent: t.tip }));
    const now = chosen;
    const text = make('p', {}, make('b', { textContent: who(now) }), ` ${place(now)}. ${now.app ? t.fromApp : money(now.long * PRICE)}`);
    const pay = make('button', { type: 'button', textContent: t.pay, onclick: () => { now.paid = true; club.tell(); } });
    const cancel = make('button', { type: 'button', className: 'quiet', textContent: t.cancel, onclick: () => { club.list = club.list.filter((b) => b !== now); club.tell(); } });
    info.replaceChildren(text, ...(now.paid ? [] : [pay]), cancel);
  }
  function drag(e, el, b) {
    const box0 = el.getBoundingClientRect(), one = box0.width / b.long;
    let dx = 0, dy = 0;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (m) => {
      dx = m.clientX - e.clientX; dy = m.clientY - e.clientY;
      if (Math.hypot(dx, dy) > 5) { el.classList.add('held'); el.style.transform = `translate(${dx}px,${dy}px)`; }
    };
    el.onlostpointercapture = () => {
      el.onpointermove = null;
      if (!el.classList.contains('held')) return;
      el.onclick = null;
      const x = root.dir === 'rtl' ? box0.right + dx - one / 2 : box0.left + dx + one / 2;
      const slot = document.elementsFromPoint(x, box0.top + dy + box0.height / 2).find((o) => o.matches('.slot'));
      chosen = b;
      if (slot && move(b, +slot.dataset.c, +slot.dataset.h)) return;
      if (!moving()) return draw();
      el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(draw, draw);
      el.style.transform = '';
    };
  }
  document.addEventListener('club', () => { const last = club.list.at(-1); if (last?.app && !last.seen) { last.seen = true; chosen = fresh = last; } draw(); });
  draw();
}

function phone(box) {
  const t = JSON.parse(box.dataset.phone), page = $('.phone-page', box), names = JSON.parse($('[data-club]').dataset.club);
  let court = 2, hour = null, busy = false;
  const show = () => { if (moving()) page.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
  function choose() {
    const free = HOURS.filter((h) => club.free(court, h));
    if (!free.includes(hour)) hour = free.includes(18) ? 18 : free[0] ?? null;
    const focus = page.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    const pick = (label, items) => make('div', { role: 'group', ariaLabel: label }, make('p', { textContent: label }), make('div', { className: 'chips' }, ...items));
    const chip = (key, text, on, off, act) => { const el = make('button', { type: 'button', textContent: text, ariaPressed: on, disabled: off, onclick: act }); el.dataset.k = key; if (off) el.ariaLabel = `${text}, ${t.taken}`; return el; };
    const book = make('button', { type: 'button', className: 'book', textContent: hour ? t.book : t.full, disabled: !hour, onclick: async () => {
      if (busy) return;
      busy = true;
      book.textContent = t.booking;
      book.classList.add('busy');
      await wait(moving() ? 850 : 0);
      busy = false;
      const made = { court, hour, paid: true, app: true };
      page.dataset.done = '';
      club.add(made);
      done(made);
    } });
    page.replaceChildren(
      pick(t.pickCourt, COURTS.map((c) => chip(`c${c}`, c, c === court, false, () => { court = c; choose(); }))),
      pick(t.pickTime, HOURS.map((h) => chip(`h${h}`, clock(h), h === hour, !free.includes(h), () => { hour = h; choose(); }))), book);
    if (focus) $(`[data-k="${focus}"]`, page)?.focus({ preventScroll: true });
  }
  function done(b) {
    page.replaceChildren(
      make('div', { className: 'ticket', role: 'status' }, make('p', { textContent: t.done }), make('b', { textContent: clock(b.hour) }), make('p', { textContent: `${names.court} ${b.court}` })),
      make('button', { type: 'button', className: 'book', textContent: t.see, onclick: () => $('#tab-1').click() }),
      make('button', { type: 'button', className: 'quiet', textContent: t.again, onclick: () => { delete page.dataset.done; choose(); show(); } }));
    show();
    $('.book', page).focus({ preventScroll: true });
  }
  document.addEventListener('club', () => { if (!('done' in page.dataset) && !busy) choose(); });
  choose();
}

/* 4: one headline, 75 languages. */
function tongues(box) {
  const line = $('p', box), buttons = $$('button', box);
  let mine = false, seen = false;
  function say(b) {
    buttons.forEach((o) => o.setAttribute('aria-pressed', o === b));
    line.lang = b.dataset.l;
    line.dir = b.dataset.d;
    $$('b', line).forEach((el, i) => {
      el.textContent = i ? b.dataset.z : b.dataset.a;
      if (moving()) el.animate([{ opacity: 0, transform: 'translateY(.35em)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 70, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
  buttons.forEach((b) => b.addEventListener('click', () => { mine = true; say(b); }));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.5 }).observe(box);
  // Changes by itself until someone picks a language.
  setInterval(() => {
    if (mine || !seen || !moving() || document.hidden) return;
    const now = buttons.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    say(buttons[(now + 7) % buttons.length]);
  }, 1700);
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

/* The panel that restyles the whole site. */
function restyle(form) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('look2')) || {}; } catch { /* private mode */ }
  const f = form.elements;
  function fill() {
    f.accent.value = saved.accent ?? f.accent[0].value;
    f.round.value = saved.round ?? 1.3;
    f.weight.value = saved.weight ?? 800;
    f.dark.checked = saved.dark ?? false;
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
    if (i.name === 'accent' || i.name === 'dark') spread(i.closest('label')); else apply();
  });
  form.addEventListener('reset', (e) => { e.preventDefault(); saved = {}; spread(e.target); fill(); });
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
$$('.case-picture video, [data-play]').forEach((v) => new IntersectionObserver(([e]) => {
  if (e.isIntersecting && moving()) v.play().catch(() => {}); else v.pause();
}, { threshold: 0.2 }).observe(v));

$$('[role=tablist]').forEach(tabs);
$$('[data-shop]').forEach((b) => once(b, shop, 0.15));
$$('[data-club]').forEach(platform);
$$('[data-phone]').forEach(phone);
$$('[data-tongues]').forEach(tongues);
$$('.portrait').forEach(portrait);
$$('[data-throw]').forEach((l) => once(l, (el) => skills(el).catch(() => {}), 0.2));
restyle($('#look'));
addEventListener('scroll', () => $('.restyle').classList.toggle('small', scrollY > 300), { passive: true });
document.fonts.ready.then(() => $$('[data-kinetic]').forEach(kinetic));
