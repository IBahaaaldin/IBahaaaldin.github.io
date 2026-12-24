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

// Calls step(progress 0 to 1) every frame for ms. Resolves false if cancelled.
function tween(ms, step, alive = () => true) {
  return new Promise((done) => {
    const start = performance.now();
    requestAnimationFrame(function frame(now) {
      if (!alive()) return done(false);
      const k = clamp((now - start) / ms, 0, 1);
      step(k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
      if (k < 1) requestAnimationFrame(frame); else done(true);
    });
  });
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

/* What I do: tabs with real work inside. */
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

/* 1: two versions of one page, and a line to drag between them. */
function split(box) {
  const grip = $('.grip', box);
  let at = 50, touched = false;
  const set = (v) => {
    at = clamp(v, 0, 100);
    box.style.setProperty('--at', `${at}%`);
    grip.setAttribute('aria-valuenow', Math.round(at));
  };
  box.addEventListener('pointerdown', (e) => {
    touched = true;
    box.setPointerCapture(e.pointerId);
    const drag = (m) => { const r = box.getBoundingClientRect(); set((m.clientX - r.left) / r.width * 100); };
    drag(e);
    box.addEventListener('pointermove', drag);
    box.addEventListener('lostpointercapture', () => box.removeEventListener('pointermove', drag), { once: true });
  });
  grip.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, Home: -100, End: 100 }[e.key];
    if (step) { e.preventDefault(); touched = true; set(at + step); }
  });
  once(box, async () => {
    const go = (a, b, ms) => tween(ms, (k) => set(a + (b - a) * k), () => !touched);
    if (moving() && await go(50, 88, 900) && await go(88, 14, 1500)) go(14, 50, 1000);
  }, 0.6);
}

/* 3: phones you can swipe, or drag with a mouse. */
function strip(list) {
  const centre = () => { list.scrollLeft = list.children[1].offsetLeft - (list.clientWidth - list.children[1].offsetWidth) / 2; };
  new ResizeObserver(centre).observe(list);
  list.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    const from = e.clientX, was = list.scrollLeft;
    list.setPointerCapture(e.pointerId);
    list.classList.add('held');
    const drag = (m) => { list.scrollLeft = was - (m.clientX - from) * 1.4; };
    list.addEventListener('pointermove', drag);
    list.addEventListener('lostpointercapture', () => {
      list.removeEventListener('pointermove', drag);
      const mid = list.scrollLeft + list.clientWidth / 2;
      const near = [...list.children].reduce((a, b) => (Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) ? b : a));
      list.scrollTo({ left: near.offsetLeft - (list.clientWidth - near.offsetWidth) / 2, behavior: moving() ? 'smooth' : 'auto' });
      setTimeout(() => list.classList.remove('held'), 450);
    }, { once: true });
  });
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
$$('[data-split]').forEach(split);
$$('[data-strip]').forEach(strip);
$$('[data-tongues]').forEach(tongues);
$$('.portrait').forEach(portrait);
$$('[data-throw]').forEach((l) => once(l, (el) => skills(el).catch(() => {}), 0.2));
restyle($('#look'));
addEventListener('scroll', () => $('.restyle').classList.toggle('small', scrollY > 300), { passive: true });
document.fonts.ready.then(() => $$('[data-kinetic]').forEach(kinetic));
