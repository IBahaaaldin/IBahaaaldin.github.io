// Builds every page, in English and Arabic, from data/site.json and data/github.json.
// Run: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const root = new URL('./', import.meta.url);
const d = JSON.parse(readFileSync(new URL('data/site.json', root), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const github = JSON.parse(readFileSync(new URL('data/github.json', root), 'utf8'));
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

// Everything the pages of one language share. `path` is the page's address inside that language.
// Applies the visitor's saved look before the page is painted. app.js uses the same function.
const LOOK = `function look(s){var r=document.documentElement,y=r.style;r.classList.add('js');s.accent?y.setProperty('--amber',s.accent):y.removeProperty('--amber');s.round!=null?y.setProperty('--r',s.round):y.removeProperty('--r');s.weight?y.setProperty('--w',s.weight):y.removeProperty('--w');y.colorScheme=s.dark==null?'':s.dark?'dark':'light';r.dataset.motion=(s.motion==null?!matchMedia('(prefers-reduced-motion:reduce)').matches:s.motion)?'on':'off'}try{look(JSON.parse(localStorage.getItem('look'))||{})}catch(e){look({})}`;

const ACCENTS = ['#ffc21a', '#7fe0ae', '#8fc9ff', '#ffa3c7', '#ff9478'];

function restyle(t) {
  const r = t.restyle;
  return `<button class="restyle" type="button" popovertarget="look"><i aria-hidden="true"></i><span>${esc(r.open)}</span></button>
<form id="look" popover aria-label="${esc(r.title)}">
  <b>${esc(r.title)}</b>
  <fieldset><legend>${esc(r.colour)}</legend>${ACCENTS.map((c, i) => `<label style="--c:${c}"><input type="radio" name="accent" value="${c}"${i ? '' : ' checked'}><span class="sr">${esc(r.colours[i])}</span></label>`).join('')}</fieldset>
  <label>${esc(r.corners)}<input type="range" name="round" min="0" max="2.2" step="0.1" value="1"></label>
  <label>${esc(r.weight)}<input type="range" name="weight" min="400" max="900" step="10" value="800"></label>
  <label>${esc(r.dark)}<input type="checkbox" role="switch" name="dark"></label>
  <label>${esc(r.motion)}<input type="checkbox" role="switch" name="motion" checked></label>
  <button type="reset">${esc(r.reset)}</button>
</form>`;
}

// The four working demos in "What I do".
function shopDemo(m, lang) {
  const shop = (l) => {
    const s = d.text[l].demos.shop;
    return `<div class="shop" lang="${l}" dir="${l === 'ar' ? 'rtl' : 'ltr'}"${l === lang ? '' : ' hidden'}>
        <div class="shop-bar"><b>${esc(s.name)}</b>${s.links.map((x) => `<span>${esc(x)}</span>`).join('')}<em>${esc(s.bag)} <output>0</output></em><i></i></div>
        <div class="shop-top"><div><strong>${esc(s.title)}</strong><p>${esc(s.body)}</p><u>${esc(s.cta)}</u></div><div class="sun"><i></i><i></i><i></i></div></div>
        <div class="shop-items">${s.items.map(([n, b, price]) => `<div><i></i><b>${esc(n)}</b><small>${esc(b)}</small><span>${esc(l === 'ar' ? `${price} ${s.currency}` : `${s.currency} ${price}`)}</span><button type="button">${esc(s.add)}<span class="sr"> ${esc(n)}</span></button></div>`).join('')}</div>
      </div>`;
  };
  return `<div class="stage" dir="ltr" data-squeeze data-names="${esc([m.site.phone, m.site.tablet, m.site.laptop].join('|'))}">
      <div class="frame"><div class="chrome"><i></i><i></i><i></i><span dir="auto">${esc(m.site.label)}</span><button type="button" data-flip aria-label="English / العربية">${lang === 'ar' ? 'EN' : 'ع'}</button></div><div class="view">${shop('en')}${shop('ar')}</div></div>
      <div class="grip" role="slider" tabindex="0" aria-label="${esc(m.site.grip)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"></div>
    </div><p class="hint"><span>${esc(m.site.hint)}</span><output></output></p>`;
}

function payDemo(m) {
  const p = m.pay;
  return `<div class="pay" data-pay data-steps="${esc(p.steps.join('|'))}" data-buttons="${esc(p.buttons.join('|'))}" data-step="0">
      <ol>${p.who.map((w) => `<li><i aria-hidden="true"></i>${esc(w)}</li>`).join('')}</ol><b aria-hidden="true">${esc(p.amount)}</b>
      <p aria-live="polite">${esc(p.steps[0])}</p><button type="button" class="btn">${esc(p.buttons[0])}</button>
    </div>`;
}

function appDemo(m) {
  const a = m.app;
  return `<div class="handset" data-deck><div class="screen"><div class="app-bar"><b>${esc(a.title)}</b><span>${esc(a.saved)} <output aria-live="polite">0</output></span></div>
      <div class="deck">${a.cards.map(([n, place, when], i) => `<div class="job j${i}"><i aria-hidden="true"></i><b>${esc(n)}</b><span>${esc(place)}</span><span>${esc(when)}</span></div>`).join('')}</div>
      <div class="app-act"><button type="button" data-go="-1">${esc(a.skip)}</button><button type="button" data-go="1">${esc(a.save)}</button></div></div></div><p class="hint">${esc(a.hint)}</p>`;
}

function chatDemo(m) {
  const c = m.chat;
  return `<div class="chat" data-chat><b>${esc(c.title)}</b><div class="log"></div><p class="sr" aria-live="polite"></p>
      <div class="asks">${c.qa.map(([q, a]) => `<button type="button" data-a="${esc(a)}">${esc(q)}</button>`).join('')}</div><small>${esc(c.note)}</small></div>`;
}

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
<meta name="theme-color" content="#ffc21a">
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
${body(`<nav class="wrap">
    <a class="logo" href="${path ? home : '#main'}">${esc(t.name)}</a>
    <div class="links">
      ${['services', 'process', 'about', 'work'].map((key) => `<a href="${section}#${key}">${esc(t.nav[key])}</a>`).join('')}<a href="#contact">${esc(t.nav.contact)}</a>
    </div>
    <a class="lang" href="${other || './'}" lang="${ar ? 'en' : 'ar'}" hreflang="${ar ? 'en' : 'ar'}">${esc(t.nav.other)}</a>
  </nav>`)}
<footer id="contact">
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
  const { t, base, img, month, c } = k;

  const work = shown.map((p) => `
      <a class="card ${p.theme}" href="projects/${p.id}/"><span>${img(p.image, p[lang].alt)}</span><h4>${esc(p[lang].name)}</h4><p>${esc(p[lang].summary)}</p></a>`).join('');

  // A project without its own text here falls back to its GitHub description, in English.
  const tools = github.map((r) => {
    const own = d.github.text[r.repo];
    const text = own?.[lang] ? esc(own[lang]) : `<span lang="en" dir="ltr">${esc(own?.en ?? r.description)}</span>`;
    return `
      <li><a href="${r.url}"><bdi>${esc(own?.name ?? r.repo.replace(/[-_]+/g, ' ').trim())}</bdi></a><p>${text}</p><time datetime="${r.pushed}">${month(r.pushed)}</time></li>`;
  }).join('');

  const quotes = d.quotes.map((q) => `
    <figure><blockquote>${esc(q[lang])}</blockquote><figcaption>${esc(q.name)}, ${esc(q[`role_${lang}`])}</figcaption></figure>`).join('');

  const person = {
    '@context': 'https://schema.org', '@type': 'Person', name: t.name, jobTitle: 'Full-Stack Developer', url: d.url + k.here,
    address: { '@type': 'PostalAddress', addressLocality: 'Dubai', addressCountry: 'AE' }, sameAs: [c.github, c.linkedin],
  };

  return layout(k, { title: t.title, description: t.description, person, body: (nav) => `<header class="hero">
  ${nav}
  <div class="wrap hero-grid">
    <div class="hero-text">
      <h1 data-kinetic>${esc(t.hero.heading).replace('\n', '<br>')}</h1>
      <p>${esc(t.hero.body)}</p>
      <div class="actions"><a class="btn" href="#contact">${esc(t.hero.primary)}</a><a class="btn line" href="${base}${c.cv}">${esc(t.nav.cv)}</a></div>
      <p class="status">${esc(t.hero.status)}</p>
    </div>
    <div class="portrait"><span aria-hidden="true" lang="ar">بهاء</span>${img('bahaa', t.name, 'fetchpriority="high"')}</div>
  </div>
</header>
<main id="main">
<section class="services" id="services" aria-labelledby="h-services">
  <div class="wrap">
    <h2 id="h-services">${esc(t.servicesHeading)}</h2>
    <p class="try">${esc(t.tryIt)}</p>
    <div class="demos">${[shopDemo, payDemo, appDemo, chatDemo].map((demo, i) => `
      <article class="demo ${['d-site', 'd-pay', 'd-app', 'd-chat'][i]}"><div class="say"><h3>${esc(t.services[i][0])}</h3><p>${esc(t.services[i][1])}</p></div>${demo(t.demos, lang)}</article>`).join('')}
    </div>
  </div>
</section>
<section class="process wrap" id="process" aria-labelledby="h-process">
  <h2 id="h-process">${esc(t.processHeading)}</h2>
  <ol>${t.process.map(([n, b]) => `<li><h3>${esc(n)}</h3><p>${esc(b)}</p></li>`).join('')}</ol>
</section>
<section class="story" id="about" aria-labelledby="h-about">
  <div class="wrap">
    <h2 id="h-about">${esc(t.aboutHeading)}</h2>
    <dl class="years">${t.story.map(([y, b]) => `<div><dt>${esc(y)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <div class="skills"><h3>${esc(t.skillsLabel)}</h3><p>${esc(t.skillsHint)}</p><ul data-throw="${base}vendor/matter.min.js" dir="ltr">${d.skills.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
    <p class="speaks"><b>${esc(t.languagesLabel)}</b> ${esc(t.languages)}</p>
  </div>
</section>
<section class="work wrap" id="work" aria-labelledby="h-work">
  <h2 id="h-work">${esc(t.workHeading)}</h2>
  <h3>${esc(t.clientsLabel)}</h3>
  <div class="cards">${work}
  </div>
  <h3>${esc(t.githubLabel)}</h3>
  <ul class="tools">${tools}
  </ul>
  <p class="note">${esc(t.githubNote)} <a href="${c.github}">${esc(t.allGithub)}</a></p>
</section>
<section class="quotes"><div class="wrap"><h2>${esc(t.proof.title)}</h2><p>${esc(t.proof.body)}</p>${quotes}</div></section>
</main>` });
}

function projectPage(lang, p, next) {
  const k = kit(lang, `projects/${p.id}/`);
  const { t, base, home, img } = k;
  const x = p[lang];
  const w = t.project;
  const site = p.url.replace('https://', '');
  const picture = p.video
    ? `<video controls muted loop playsinline preload="none" poster="${base}img/${p.image}.webp" width="1120" height="700" aria-label="${esc(w.video)}"><source src="${base}img/${p.video}.mp4" type="video/mp4"></video>`
    : img(p.image, x.alt, 'fetchpriority="high"');
  return layout(k, { title: `${x.name} | ${t.name}`, description: x.summary, share: `share-${p.id}.jpg`, body: (nav) => `<header class="case ${p.theme}">
  ${nav}
  <div class="wrap case-top">
    <div>
      <h1>${esc(x.name)}</h1>
      <p>${esc(x.summary)}</p>
      <a class="btn" href="${p.url}">${esc(w.visit)} <bdi>${site}</bdi></a>
    </div>
    <dl><div><dt>${esc(w.role)}</dt><dd>${esc(x.role)}</dd></div><div><dt>${esc(w.year)}</dt><dd>${esc(p.year)}</dd></div><div><dt>${esc(w.tech)}</dt><dd><bdi>${esc(p.tech)}</bdi></dd></div></dl>
  </div>
  <div class="wrap case-picture">${picture}</div>
</header>
<main id="main">
<section class="wrap telling"><h2>${esc(w.problem)}</h2><p>${esc(x.problem)}</p></section>
<section class="wrap telling"><h2>${esc(w.built)}</h2><dl>${x.built.map(([n, b]) => `<div><dt>${esc(n)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></section>
<section class="gallery wrap">${p.gallery.map((names, i) => {
    const phone = size(names[0])[0] < size(names[0])[1];
    return `<figure class="${phone ? 'phone' : ''}"><div>${names.map((n) => img(n, x.captions[i])).join('')}</div><figcaption>${esc(x.captions[i])}</figcaption></figure>`;
  }).join('')}</section>
<section class="wrap telling"><h2>${esc(w.hard)}</h2><p>${esc(x.hard)}</p></section>
<section class="wrap telling"><h2>${esc(w.now)}</h2><p>${esc(x.now)}</p></section>
<a class="next ${next.theme}" href="${home}projects/${next.id}/"><span class="wrap"><small>${esc(w.next)}</small><b>${esc(next[lang].name)}</b></span></a>
</main>` });
}

// GitHub shows this page at any missing address, so its links are absolute.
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
