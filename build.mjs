// Builds every page, in English and Arabic, from data/site.json and data/github.json.
// Run: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const root = new URL('./', import.meta.url);
const d = JSON.parse(readFileSync(new URL('data/site.json', root), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const github = JSON.parse(readFileSync(new URL('data/github.json', root), 'utf8'));
const read = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, root), 'utf8'));
const tech = read('tech');
// The skills in site.json, then any that update.mjs found in the public projects.
const skills = [...new Set([...d.skills, ...read('found')])].slice(0, 28);
const shown = d.projects.filter((p) => p.show);

// Width and height from a WebP header, so images never shift the page.
function size(name) {
  const file = new URL(`img/${name}.webp`, root);
  if (!existsSync(file)) throw new Error(`Missing image: img/${name}.webp`);
  const b = readFileSync(file);
  const type = b.toString('latin1', 12, 16);
  if (type === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (type === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  const n = b.readUInt32LE(21);
  return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1];
}

// A skill in its own brand colour, with black or white text, whichever reads better.
const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const skill = (name) => {
  const t = tech[name];
  if (!t) return `<li>${esc(name)}</li>`;
  const l = light(t.colour);
  return `<li style="--c:${t.colour};--on:${(l + 0.05) / 0.057 > 1.05 / (l + 0.05) ? 'var(--ink)' : '#fff'}"><svg viewBox="${t.box ?? '0 0 24 24'}" aria-hidden="true"><path d="${t.path}"/></svg>${esc(name)}</li>`;
};

// Everything the pages of one language share. `path` is the page's address inside that language.
// Applies the visitor's saved look before the page is painted. app.js uses the same function.
const LOOK = `function look(s){var r=document.documentElement,y=r.style;r.classList.add('js');s.accent?y.setProperty('--accent',s.accent):y.removeProperty('--accent');s.round!=null?y.setProperty('--r',s.round):y.removeProperty('--r');s.weight?y.setProperty('--w',s.weight):y.removeProperty('--w');y.colorScheme=r.dataset.theme=s.dark?'dark':'light';document.querySelector('meta[name=theme-color]').content=s.dark?'#15140f':'#ffffff';r.dataset.motion=(s.motion==null?!matchMedia('(prefers-reduced-motion:reduce)').matches:s.motion)?'on':'off'}try{look(JSON.parse(localStorage.getItem('look2'))||{})}catch(e){look({})}`;

const ACCENTS = ['#ff7d5c', '#ffc21a', '#7fe0ae', '#8fc9ff', '#ffa3c7'];

function restyle(t) {
  const r = t.restyle;
  return `<button class="restyle" type="button" popovertarget="look"><i aria-hidden="true"></i><span>${esc(r.open)}</span></button>
<form id="look" popover aria-label="${esc(r.title)}">
  <b>${esc(r.title)}</b>
  <fieldset><legend>${esc(r.colour)}</legend>${ACCENTS.map((c, i) => `<label style="--c:${c}"><input type="radio" name="accent" value="${c}"${i ? '' : ' checked'}><span class="sr">${esc(r.colours[i])}</span></label>`).join('')}</fieldset>
  <label>${esc(r.corners)}<input type="range" name="round" min="0" max="2.2" step="0.1" value="1.3"></label>
  <label>${esc(r.weight)}<input type="range" name="weight" min="400" max="900" step="10" value="800"></label>
  <label>${esc(r.motion)}<input type="checkbox" role="switch" name="motion" checked></label>
  <button type="reset">${esc(r.reset)}</button>
</form>`;
}

// "What I do": four samples, each a different product. First, a shop. app.js puts the 3D lamp in it.
const LAMPS = ['#c8492c', '#e4d3b2', '#56653a', '#1c1c20'];
function shop({ img, t, ar }) {
  const s = t.shop;
  return `<div class="shop" dir="${ar ? 'rtl' : 'ltr'}" data-shop>${img('lamp', '')}<canvas tabindex="0" role="img" aria-label="${esc(s.lamp)}"></canvas>
        <p class="shop-bar"><b>${esc(s.name)}</b><span class="bag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Zm3.500 3V6.500a3.500 3.500 0 0 1 7 0V11"/></svg><span class="sr">${esc(s.bag)}</span><output>0</output></span></p>
        <div class="shop-text"><p class="shop-title">${esc(s.title)}</p><p>${esc(s.body)}</p>
          <div class="shop-pick"><fieldset><legend class="sr">${esc(s.colour)}</legend>${LAMPS.map((c, i) => `<label style="--c:${c}"><input type="radio" name="lamp" value="${i}"${i ? '' : ' checked'}><span class="sr">${esc(s.colours[i])}</span></label>`).join('')}</fieldset><label class="light">${esc(s.light)}<input type="checkbox" role="switch"></label></div>
          <div class="shop-buy"><button type="button" data-added="${esc(s.added)}">${esc(s.add)}</button><b>${esc(s.price)}</b></div></div></div>`;
}

// Second, a booking platform. app.js draws the seats.
function hall({ t }) {
  const h = t.hall;
  return `<div class="hall" data-hall="${esc(JSON.stringify(h))}"><div class="plan"><svg role="group" aria-label="${esc(h.map)}"></svg><p>${[350, 220, 120].map((n) => `<span class="z${n}">${esc(h.currency.replace('{n}', n))}</span>`).join('')}</p></div>
        <div class="ticket"><p class="ticket-top"><b>${esc(h.name)}</b><strong>${esc(h.title)}</strong>${esc(h.when)}</p><div class="chosen" aria-live="polite"></div><p class="ticket-sum"><span>${esc(h.total)}</span><b></b></p><button type="button">${esc(h.pay)}</button></div></div>`;
}

// Third, a food ordering app. Three phones show its three screens, and all three are one app. app.js fills them.
function food({ t, base, ar }) {
  const f = t.food;
  return `<div class="food" data-food="${esc(JSON.stringify({ ...f, img: `${base}img/`, rtl: ar }))}"><div class="phones">${f.screens.map((name, i) => `<div class="phone" role="group" aria-label="${esc(name)}"><p class="phone-top" dir="ltr" aria-hidden="true"><span>9:41</span><svg viewBox="0 0 46 12"><path d="M1 11V8M5 11V6M9 11V4M13 11V1"/><rect x="21.5" y="1.5" width="20" height="9" rx="2.5"/><path d="M24.5 6h11M44.5 5v2"/></svg></p><div class="screen screen-${i}"></div></div>`).join('')}</div></div>`;
}

// Fourth, a neural network that names a drawing. src/doodles.py trains it.
function doodle({ t }) {
  const r = t.doodle;
  return `<div class="reader" data-doodle="${esc(JSON.stringify(r))}"><div class="pad"><canvas role="img" aria-label="${esc(r.pad)}"></canvas><p>${esc(r.hint)}</p></div>
        <div class="guess"><p aria-live="polite"><b>?</b><span>${esc(r.start)}</span></p><ol aria-hidden="true">${'<li><span></span><i></i></li>'.repeat(5)}</ol><p class="note">${esc(r.note)}</p><div><button type="button">${esc(r.draw)}</button><button type="button">${esc(r.clear)}</button></div></div></div>`;
}

// The character's eyes, drawn over the picture so they can follow the pointer.
const EYES = `<svg class="eyes" viewBox="500 350 340 100" aria-hidden="true"><defs>
  <radialGradient id="iris"><stop offset=".5" stop-color="#6b4c12"/><stop offset=".8" stop-color="#8d6c1f"/><stop offset=".93" stop-color="#7a5a18"/><stop offset="1" stop-color="#2c1a0c"/></radialGradient>
  <linearGradient id="lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1d12" stop-opacity=".75"/><stop offset=".3" stop-color="#4a1d12" stop-opacity="0"/></linearGradient>
  <path id="eye-l" d="M527.6 408.5C531 397 548 383.6 571 383.4C591 383.2 604 394 607.4 410C607 418 592 423 566 423.2C543 423 529 417 527.6 408.5Z"/>
  <path id="eye-r" d="M703 402C706 388 720 375.4 740 375.2C762 375 780 386 784 397.6C780 408 760 415.4 737 415.6C716 415.4 704 412 703 402Z"/>
  <clipPath id="clip-l"><use href="#eye-l"/></clipPath><clipPath id="clip-r"><use href="#eye-r"/></clipPath></defs>
  ${[['l', 576, 404], ['r', 736.7, 396.3]].map(([s, x, y]) => `<g clip-path="url(#clip-${s})"><use href="#eye-${s}" fill="${s === 'l' ? '#cfc6c6' : '#ddd5d3'}"/><g class="ball"><circle cx="${x}" cy="${y}" r="21.3" fill="url(#iris)"/><circle cx="${x}" cy="${y}" r="11.8" fill="#0b0806"/><circle cx="${x + 10}" cy="${y - 9}" r="2.7" fill="#fff"/></g><use href="#eye-${s}" fill="url(#lid)"/><use class="lid" href="#eye-${s}" fill="${s === 'l' ? '#b5745b' : '#d58c6c'}"/></g>`).join('')}</svg>`;

function kit(lang, path) {
  const ar = lang === 'ar';
  const t = d.text[lang];
  const here = (ar ? 'ar/' : '') + path;
  const base = '../'.repeat(here.split('/').length - 1);
  const home = base + (ar ? 'ar/' : '');
  const img = (name, alt, extra = 'loading="lazy"') => {
    const [w, h] = size(name);
    return `<img src="${base}img/${name}.webp" width="${w}" height="${h}" alt="${esc(alt)}" ${extra}>`;
  };
  const month = (day) => new Intl.DateTimeFormat(ar ? 'ar-AE-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(day));
  const whatsapp = `https://wa.me/${d.contact.whatsapp}?text=${encodeURIComponent(t.whatsappText)}`;
  return { ar, t, here, path, lang, base, home, img, month, whatsapp, c: d.contact };
}

function layout(k, { title, description, share = 'share.png', person, body }) {
  const { ar, t, here, path, lang, base, home, month, c } = k;
  const self = d.url + here;
  const other = base + (ar ? '' : 'ar/') + path;
  const section = path ? home : '';
  return `<!doctype html>
<html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="${self}">
<link rel="alternate" hreflang="en" href="${d.url}${path}">
<link rel="alternate" hreflang="ar" href="${d.url}ar/${path}">
<link rel="alternate" hreflang="x-default" href="${d.url}${path}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${self}">
<meta property="og:locale" content="${ar ? 'ar_AE' : 'en_US'}">
<meta property="og:image" content="${d.url}img/${share}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}img/icon.svg" type="image/svg+xml">
<link rel="preload" href="${base}fonts/kufam-${ar ? 'arabic' : 'latin'}-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css">
<script>${LOOK}</script>
<script type="module" src="${base}app.js"></script>
${person ? `<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body>
<a class="skip" href="#main">${esc(t.nav.skip)}</a>
<div class="bar"><nav class="wrap">
    <a class="logo" href="${path ? home : '#top'}">${esc(t.name)}</a>
    <div class="links" id="menu">
      ${['services', 'process', 'about', 'work'].map((key) => `<a href="${section}#${key}">${esc(t.nav[key])}</a>`).join('')}<a href="#contact">${esc(t.nav.contact)}</a><button class="menu-look" type="button" popovertarget="look"><i aria-hidden="true"></i>${esc(t.restyle.open)}</button>
    </div>
    <a class="lang" href="${other || './'}" lang="${ar ? 'en' : 'ar'}" hreflang="${ar ? 'en' : 'ar'}">${esc(t.nav.other)}</a>
    <button class="theme" type="button" role="switch" aria-checked="false" aria-label="${esc(t.nav.dark)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v1.800M12 19.200V21M3 12h1.800M19.200 12H21M5.600 5.600l1.300 1.300M17.100 17.100l1.300 1.300M18.400 5.600l-1.300 1.300M6.900 17.100l-1.300 1.300"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.500 14.200A8 8 0 0 1 9.800 4.500a8 8 0 1 0 9.700 9.700Z"/></svg></button>
    <button class="menu" type="button" aria-expanded="false" aria-controls="menu" aria-label="${esc(t.nav.menu)}"><i aria-hidden="true"></i></button>
  </nav></div>
${body}
<footer id="contact" class="view">
  <div class="wrap">
    <h2 data-kinetic>${esc(t.contactHeading)}</h2>
    <p>${esc(t.contactBody)}</p>
    <div class="actions"><a class="btn" href="${k.whatsapp}">${esc(t.whatsapp)}</a><a class="btn line" href="mailto:${c.email}">${esc(t.emailLabel)}</a></div>
    <div class="foot"><button type="button" data-copy="${esc(t.copied)}"><bdi>${esc(c.email)}</bdi></button><span><bdi>${esc(c.phone)}</bdi></span><a href="${c.linkedin}">LinkedIn</a><a href="${c.github}">GitHub</a><a href="${base}${c.cv}">${esc(t.nav.cv)}</a><span>${esc(t.updated)} ${month(d.updated)}</span></div>
  </div>
</footer>
${restyle(t)}
</body>
</html>
`;
}

function homePage(lang) {
  const k = kit(lang, '');
  const { t, base, img, c } = k;

  const work = shown.map((p) => `
      <a class="tile ${p.theme}" href="projects/${p.id}/">${img(`logos/${p.logo}`, '')}<div><b>${esc(p[lang].name)}</b><p><span>${esc(p[lang].summary)}</span></p></div></a>`).join('');

  // A project without its own text here falls back to its GitHub description, in English.
  const tools = github.map((r) => {
    const own = d.github.text[r.repo];
    const text = own?.[lang] ? esc(own[lang]) : `<span lang="en" dir="ltr">${esc(own?.en ?? r.description)}</span>`;
    const name = own?.name ?? r.repo.replace(/[-_]+/g, ' ').trim();
    const file = ['webp', 'svg', 'png'].map((x) => `img/icons/${r.repo}.${x}`).find((f) => existsSync(new URL(f, root)));
    const icon = file ? `<img src="${base}${file}" width="256" height="256" alt="" loading="lazy">` : `<i aria-hidden="true">${esc(name[0].toUpperCase())}</i>`;
    return `
      <li><a href="${r.url}">${icon}<bdi>${esc(name)}</bdi></a><p>${text}</p></li>`;
  }).join('');

  const quotes = d.quotes.map((q) => `
    <figure><blockquote>${esc(q[lang])}</blockquote><figcaption>${esc(q.name)}, ${esc(q[`role_${lang}`])}</figcaption></figure>`).join('');

  const person = {
    '@context': 'https://schema.org', '@type': 'Person', name: t.name, jobTitle: 'Full-Stack Developer', url: d.url + k.here,
    address: { '@type': 'PostalAddress', addressLocality: 'Dubai', addressCountry: 'AE' }, sameAs: [c.github, c.linkedin],
  };

  return layout(k, { title: t.title, description: t.description, person, body: `<header class="hero view" id="top">
  <div class="wrap hero-grid">
    <div class="hero-text">
      <h1 data-kinetic>${esc(t.hero.heading).replace('\n', '<br>')}</h1>
      <p>${esc(t.hero.body)}</p>
      <div class="actions"><a class="btn" href="#contact">${esc(t.hero.primary)}</a><a class="btn line" href="${base}${c.cv}">${esc(t.nav.cv)}</a></div>
      <p class="status">${esc(t.hero.status)}</p>
    </div>
    <div class="portrait"><span aria-hidden="true" lang="ar">بهاء</span><div class="me">${img('character', t.name, 'fetchpriority="high"')}${EYES}</div></div>
  </div>
</header>
<main id="main">
<section class="services view" id="services" aria-labelledby="h-services">
  <div class="wrap show">
    <div class="show-head"><h2 id="h-services">${esc(t.servicesHeading)}</h2><p>${esc(t.tryIt)}</p></div>
    <div class="tabs" role="tablist" aria-labelledby="h-services" aria-orientation="vertical">${t.services.map(([n], i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}>${esc(n)}</button>`).join('')}</div>
    <div class="panels">${[shop, hall, food, doodle].map((sample, i) => `
      <div class="panel" role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}"><h3>${esc(t.services[i][0])}</h3>${sample(k)}<p class="say">${esc(t.services[i][1])}</p></div>`).join('')}
    </div>
  </div>
</section>
<section class="process view" id="process" aria-labelledby="h-process">
  <div class="wrap">
  <h2 id="h-process">${esc(t.processHeading)}</h2>
  <ol>${t.process.map(([n, b]) => `<li><h3>${esc(n)}</h3><p>${esc(b)}</p></li>`).join('')}</ol>
  </div>
</section>
<section class="story view" id="about" aria-labelledby="h-about">
  <div class="wrap">
    <h2 id="h-about">${esc(t.aboutHeading)}</h2>
    <dl class="years">${t.story.map(([y, b]) => `<div><dt>${esc(y)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <div class="skills"><h3>${esc(t.skillsLabel)}</h3><p>${esc(t.skillsHint)}</p><p class="speaks"><b>${esc(t.languagesLabel)}</b> ${esc(t.languages)}</p><ul data-throw="${base}vendor/matter.min.js" dir="ltr">${skills.map(skill).join('')}</ul></div>
  </div>
</section>
<section class="work view" id="work" aria-labelledby="h-work">
  <div class="wrap">
    <div class="work-head"><h2 id="h-work">${esc(t.workHeading)}</h2><p>${esc(t.proof.body)}</p></div>
    <div class="tiles">${work}
    </div>
  </div>
</section>
<section class="own view" id="tools" aria-labelledby="h-tools">
  <div class="wrap own-grid">
    <div class="own-head"><h2 id="h-tools">${esc(t.githubLabel)}</h2><p>${esc(t.githubNote)}</p><a href="${c.github}">${esc(t.allGithub)}</a></div>
    <ul class="tools">${tools}
    </ul>
  </div>
</section>
${quotes && `<section class="quotes"><div class="wrap">${quotes}</div></section>`}
</main>` });
}

function projectPage(lang, p, next) {
  const k = kit(lang, `projects/${p.id}/`);
  const { t, base, home, img } = k;
  const x = p[lang];
  const w = t.project;
  const site = p.url.replace('https://', '');
  const picture = p.video
    ? `<video muted loop playsinline preload="none" poster="${base}img/${p.video}-poster.webp" width="1280" height="720" aria-label="${esc(x.alt)}"><source src="${base}img/${p.video}.mp4" type="video/mp4"></video><button type="button" class="play" data-play="${esc(w.play)}" data-pause="${esc(w.pause)}" aria-label="${esc(w.play)}"></button>`
    : img(p.image, x.alt, 'fetchpriority="high"');
  return layout(k, { title: `${x.name} | ${t.name}`, description: x.summary, share: `share-${p.id}.jpg`, body: `<header class="case ${p.theme}">
  <div class="wrap case-top">
    <div>
      <h1>${esc(x.name)}</h1>
      <p>${esc(x.summary)}</p>
      <a class="btn" href="${p.url}">${esc(w.visit)} <bdi>${site}</bdi></a>
    </div>
    <dl><div><dt>${esc(w.role)}</dt><dd>${esc(x.role)}</dd></div><div><dt>${esc(w.year)}</dt><dd>${esc(p.year)}</dd></div><div><dt>${esc(w.tech)}</dt><dd><bdi>${esc(p.tech)}</bdi></dd></div></dl>
  </div>
  <div class="wrap case-picture"><div>${picture}</div></div>
</header>
<main id="main">
<section class="wrap telling"><h2>${esc(w.problem)}</h2><p>${esc(x.problem)}</p></section>
<section class="wrap telling"><h2>${esc(w.built)}</h2><dl>${x.built.map(([n, b]) => `<div><dt>${esc(n)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></section>
<section class="gallery wrap">${p.gallery.map((n, i) => `<figure>${img(n, x.pictures[i])}<figcaption>${esc(x.captions[i])}</figcaption></figure>`).join('')}<p>${esc(w.made)}</p></section>
<section class="wrap telling"><h2>${esc(w.hard)}</h2><p>${esc(x.hard)}</p></section>
<section class="wrap telling"><h2>${esc(w.now)}</h2><p>${esc(x.now)}</p></section>
<a class="next ${next.theme}" href="${home}projects/${next.id}/"><span class="wrap"><small>${esc(w.next)}</small><b>${esc(next[lang].name)}</b></span></a>
</main>` });
}

// GitHub shows this page at any missing address, so its links are absolute.
// The demos used to have a repository each. Their old addresses land on the missing page once those are private.
const movedDemos = `(() => {
  const [, name] = location.pathname.split('/'), cars = { 'hero-porsche-911-gt3-rs': 'porsche-911/', 'hero-ram-1500-trx': 'trucks/?car=ram', 'hero-gmc-sierra-at4x': 'trucks/?car=sierra', 'hero-ford-f150-raptor-r': 'trucks/?car=raptor', 'hero-chevrolet-silverado-zr2': 'trucks/?car=silverado' };
  const to = cars[name] ? 'ui-demos/cars/' + cars[name] : name.startsWith('navbar-') ? 'ui-demos/navbars/' + name.slice(7) + '/' : name.startsWith('hero-') ? '' : null;
  if (to !== null) location.replace('/' + to);
})()`;
function missingPage() {
  const one = (lang) => {
    const m = d.text[lang].missing;
    return `<div lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><h1>${esc(m.title)}</h1><p>${esc(m.body)}</p><a class="btn" href="${d.url}${lang === 'ar' ? 'ar/' : ''}">${esc(m.button)}</a></div>`;
  };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.text.en.missing.title)}</title>
<meta name="robots" content="noindex">
<link rel="icon" href="${d.url}img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${d.url}style.css">
<script>${movedDemos}</script>
</head>
<body class="missing"><main class="wrap">${one('en')}${one('ar')}</main></body>
</html>
`;
}

const write = (path, html) => {
  const file = new URL(path, root);
  mkdirSync(new URL('./', file), { recursive: true });
  writeFileSync(file, html);
};
const paths = [''];
for (const lang of ['en', 'ar']) {
  const folder = lang === 'ar' ? 'ar/' : '';
  write(`${folder}index.html`, homePage(lang));
  shown.forEach((p, i) => write(`${folder}projects/${p.id}/index.html`, projectPage(lang, p, shown[(i + 1) % shown.length])));
}
paths.push(...shown.map((p) => `projects/${p.id}/`));
write('404.html', missingPage());
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', 'ar/'].flatMap((l) => paths.map((p) => `<url><loc>${d.url}${l}${p}</loc><lastmod>${d.updated}</lastmod></url>`)).join('')}</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${d.url}sitemap.xml\n`);
console.log(`Built ${paths.length * 2} pages with ${shown.length} client projects and ${github.length} from GitHub`);
