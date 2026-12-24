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

/* The portrait: the name and the photo move at different depths. */
function portrait(box) {
  const hero = box.closest('header');
  const move = (x, y) => { box.style.setProperty('--x', x.toFixed(3)); box.style.setProperty('--y', y.toFixed(3)); };
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && moving()) move(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
  });
  hero.addEventListener('pointerleave', () => move(0, 0));
}

/* Demo 1: a shop you can squeeze from laptop to phone. */
function squeeze(stage) {
  const frame = $('.frame', stage), view = $('.view', stage), grip = $('.grip', stage);
  const label = $('output', stage.nextElementSibling), names = stage.dataset.names.split('|');
  const small = stage.clientWidth < 560;
  let at = 1, touched = false;

  function set(v) {
    at = clamp(v, 0, 1);
    const room = stage.clientWidth - 22;
    const least = Math.min(340, room * 0.82);
    const shown = least + (room - least) * at;
    const real = 340 + (Math.max(room, 1000) - 340) * at;
    const k = shown / real;
    frame.style.width = `${shown}px`;
    view.style.cssText = `width:${real}px;transform:scale(${k})`;
    const tall = Math.min(stage.clientHeight, view.offsetHeight * k + 40);
    frame.style.height = `${tall}px`;
    grip.style.cssText = `left:${shown}px;height:${tall}px`;
    const text = `${names[real < 560 ? 0 : real < 860 ? 1 : 2]} ${Math.round(real)}px`;
    label.textContent = text;
    grip.setAttribute('aria-valuenow', Math.round(at * 100));
    grip.setAttribute('aria-valuetext', text);
  }

  grip.addEventListener('pointerdown', (e) => {
    touched = true;
    grip.setPointerCapture(e.pointerId);
    const from = e.clientX, was = at;
    const room = stage.clientWidth - 22;
    const drag = (m) => set(was + (m.clientX - from) / (room - Math.min(340, room * 0.82)));
    grip.addEventListener('pointermove', drag);
    grip.addEventListener('lostpointercapture', () => grip.removeEventListener('pointermove', drag), { once: true });
  });
  grip.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -0.08, ArrowDown: -0.08, ArrowRight: 0.08, ArrowUp: 0.08, Home: -1, End: 1 }[e.key];
    if (step) { e.preventDefault(); touched = true; set(at + step); }
  });
  $('[data-flip]', stage).addEventListener('click', (e) => {
    const shops = $$('.shop', stage);
    shops.forEach((s) => { s.hidden = !s.hidden; });
    set(at);
    e.currentTarget.textContent = shops[0].hidden ? 'EN' : 'ع';
  });
  $$('.shop', stage).forEach((shop) => shop.addEventListener('click', (e) => {
    const item = e.target.closest('.shop-items button');
    if (!item) return;
    const count = $('output', shop);
    count.textContent = +count.textContent + 1;
    if (moving()) {
      item.parentElement.querySelector('i').animate([{ transform: 'none' }, { transform: 'translateY(-14px) rotate(-6deg)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' });
      count.parentElement.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 350 });
    }
  }));

  set(small ? 0 : 1);
  new ResizeObserver(() => set(at)).observe(stage);
  once(stage, async () => {
    if (!moving()) return;
    const go = (a, b, ms) => tween(ms, (k) => set(a + (b - a) * k), () => !touched);
    await wait(500);
    const [a, b] = small ? [0, 1] : [1, 0];
    if (await go(a, b, 1900) && await tween(700, () => {}, () => !touched)) go(b, a, 1700);
  }, 0.6);
}

/* Demo 2: money that is held until the job is done. */
function pay(box) {
  const steps = box.dataset.steps.split('|'), buttons = box.dataset.buttons.split('|');
  $('button', box).addEventListener('click', (e) => {
    const n = (+box.dataset.step + 1) % 3;
    box.dataset.step = n;
    $('p', box).textContent = steps[n];
    e.currentTarget.textContent = buttons[n];
  });
}

/* Demo 3: cards you can throw. */
function deck(phone) {
  const pile = $('.deck', phone), count = $('output', phone);
  let busy = false;
  const top = () => pile.firstElementChild;

  async function send(way, card = top(), x = 0) {
    if (busy) return;
    busy = true;
    if (way > 0) count.textContent = +count.textContent + 1;
    if (moving()) {
      await card.animate([{ transform: `translateX(${x}px) rotate(${x / 18}deg)` }, { transform: `translateX(${way * 130}%) rotate(${way * 24}deg)`, opacity: 0 }], { duration: 320, easing: 'ease-out' }).finished;
    }
    card.style.transform = '';
    pile.append(card);
    busy = false;
  }

  pile.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.job');
    if (busy || card !== top()) return;
    card.setPointerCapture(e.pointerId);
    card.classList.add('held');
    let x = 0, last = e.clientX, speed = 0;
    const drag = (m) => {
      speed = speed * 0.6 + (m.clientX - last) * 0.4;
      last = m.clientX;
      x = m.clientX - e.clientX;
      card.style.transform = `translateX(${x}px) rotate(${x / 18}deg)`;
    };
    card.addEventListener('pointermove', drag);
    card.addEventListener('lostpointercapture', () => {
      card.removeEventListener('pointermove', drag);
      card.classList.remove('held');
      if (Math.abs(x) > 80 || (Math.abs(speed) > 7 && x * speed > 0)) send(Math.sign(x), card, x);
      else card.style.transform = '';
    }, { once: true });
  });
  $$('[data-go]', phone).forEach((b) => b.addEventListener('click', () => send(+b.dataset.go)));
}

/* Demo 4: questions with answers that type themselves. */
function chat(box) {
  const log = $('.log', box);
  let turn = 0;
  const bubble = (who, text = '') => {
    const p = document.createElement('p');
    p.className = who;
    p.textContent = text;
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  };
  async function ask(button) {
    const mine = ++turn;
    $$('button', box).forEach((b) => b.setAttribute('aria-pressed', b === button));
    log.replaceChildren();
    bubble('q', button.textContent);
    $('.sr', box).textContent = button.dataset.a;
    const words = button.dataset.a.split(' ');
    if (moving()) await wait(350);
    if (mine !== turn) return;
    const reply = bubble('a', moving() ? '' : button.dataset.a);
    if (!moving()) return;
    for (const w of words) {
      reply.append(`${w} `);
      await wait(45 + w.length * 6);
      if (mine !== turn) return;
    }
  }
  $$('button', box).forEach((b) => b.addEventListener('click', () => ask(b)));
  once(box, () => { if (!turn) ask($('button', box)); $('.sr', box).textContent = ''; }, 0.6);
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
  try { saved = JSON.parse(localStorage.getItem('look')) || {}; } catch { /* private mode */ }
  const f = form.elements;
  function fill() {
    f.accent.value = saved.accent ?? f.accent[0].value;
    f.round.value = saved.round ?? 1;
    f.weight.value = saved.weight ?? 800;
    f.dark.checked = saved.dark ?? matchMedia('(prefers-color-scheme:dark)').matches;
    f.motion.checked = moving();
  }
  function apply() {
    window.look(saved);
    $('meta[name=theme-color]').content = saved.accent ?? f.accent[0].value;
    try { localStorage.setItem('look', JSON.stringify(saved)); } catch { /* private mode */ }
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
// The picture on a card grows into the picture on its project page.
$$('.card').forEach((c) => c.addEventListener('click', () => { $('img', c).style.viewTransitionName = 'picture'; }));
addEventListener('pageshow', () => $$('.card img').forEach((i) => { i.style.viewTransitionName = ''; }));
$$('.case-picture video').forEach((v) => new IntersectionObserver(([e]) => {
  if (e.isIntersecting && moving()) v.play().catch(() => {}); else v.pause();
}, { threshold: 0.2 }).observe(v));

$$('[data-squeeze]').forEach(squeeze);
$$('[data-pay]').forEach(pay);
$$('[data-deck]').forEach(deck);
$$('[data-chat]').forEach(chat);
$$('.portrait').forEach(portrait);
$$('[data-throw]').forEach((l) => once(l, (el) => skills(el).catch(() => {}), 0.2));
restyle($('#look'));
addEventListener('scroll', () => $('.restyle').classList.toggle('small', scrollY > 300), { passive: true });
document.fonts.ready.then(() => $$('[data-kinetic]').forEach(kinetic));
