// Builds index.html (English) and ar/index.html (Arabic) from data/site.json.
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

function page(lang) {
  const t = d.text[lang];
  const ar = lang === 'ar';
  const base = ar ? '../' : '';
  const self = d.url + (ar ? 'ar/' : '');
  const c = d.contact;
  const img = (name, alt, extra = 'loading="lazy"') => {
    const [w, h] = size(name);
    return `<img src="${base}img/${name}.webp" width="${w}" height="${h}" alt="${esc(alt)}" ${extra}>`;
  };
  const month = (day) => new Intl.DateTimeFormat(ar ? 'ar-AE-u-nu-latn' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(day));

  const work = shown.map((p) => `
      <a class="card" href="${p.url}">${img(p.image, p[lang].alt)}<h4>${esc(p[lang].name)}</h4><p>${esc(p[lang].summary)}</p></a>`).join('');

  // A project without its own text here falls back to its GitHub description, in English.
  const tools = github.map((r) => {
    const own = d.github.text[r.repo];
    const text = own?.[lang] ? esc(own[lang]) : `<span lang="en" dir="ltr">${esc(own?.en ?? r.description)}</span>`;
    return `
      <li><a href="${r.url}"><bdi>${esc(own?.name ?? r.repo.replace(/[-_]+/g, ' ').trim())}</bdi></a><p>${text}</p><time datetime="${r.pushed}">${month(r.pushed)}</time></li>`;
  }).join('');

  const person = {
    '@context': 'https://schema.org', '@type': 'Person', name: t.name, jobTitle: 'Full-Stack Developer', url: self,
    address: { '@type': 'PostalAddress', addressLocality: 'Dubai', addressCountry: 'AE' }, sameAs: [c.github, c.linkedin],
  };

  return `<!doctype html>
<html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.description)}">
<meta name="theme-color" content="#ffc21a">
<link rel="canonical" href="${self}">
<link rel="alternate" hreflang="en" href="${d.url}">
<link rel="alternate" hreflang="ar" href="${d.url}ar/">
<link rel="alternate" hreflang="x-default" href="${d.url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:url" content="${self}">
<meta property="og:image" content="${d.url}img/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}img/icon.svg" type="image/svg+xml">
<link rel="preload" href="${base}fonts/kufam-${ar ? 'arabic' : 'latin'}-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css">
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="skip" href="#main">${esc(t.nav.skip)}</a>
<header class="hero">
  <nav class="wrap">
    <a class="logo" href="#main">${esc(t.name)}</a>
    <div class="links">
      ${['services', 'process', 'about', 'work', 'contact'].map((k) => `<a href="#${k}">${esc(t.nav[k])}</a>`).join('')}
    </div>
    <a class="lang" href="${ar ? '../' : 'ar/'}" lang="${ar ? 'en' : 'ar'}" hreflang="${ar ? 'en' : 'ar'}">${esc(t.nav.other)}</a>
  </nav>
  <div class="wrap hero-grid">
    <div class="hero-text">
      <h1>${esc(t.hero.heading).replace('\n', '<br>')}</h1>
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
    <dl>${t.services.map(([n, b]) => `<div><dt>${esc(n)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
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
    <dl class="facts"><div><dt>${esc(t.skillsLabel)}</dt><dd><bdi>${esc(d.skills.join(', '))}</bdi></dd></div><div><dt>${esc(t.languagesLabel)}</dt><dd>${esc(t.languages)}</dd></div></dl>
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
</main>
<footer id="contact">
  <div class="wrap">
    <h2>${esc(t.contactHeading)}</h2>
    <p>${esc(t.contactBody)}</p>
    <div class="actions"><a class="btn" href="https://wa.me/${c.whatsapp}">${esc(t.whatsapp)}</a><a class="btn line" href="mailto:${c.email}">${esc(t.emailLabel)}</a></div>
    <div class="foot"><span><bdi>${esc(c.email)}</bdi></span><span><bdi>${esc(c.phone)}</bdi></span><a href="${c.linkedin}">LinkedIn</a><a href="${c.github}">GitHub</a><a href="${base}${c.cv}">${esc(t.nav.cv)}</a><span>${esc(t.updated)} ${month(d.updated)}</span></div>
  </div>
</footer>
</body>
</html>
`;
}

mkdirSync(new URL('ar/', root), { recursive: true });
writeFileSync(new URL('index.html', root), page('en'));
writeFileSync(new URL('ar/index.html', root), page('ar'));
writeFileSync(new URL('sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', 'ar/'].map((p) => `<url><loc>${d.url}${p}</loc><lastmod>${d.updated}</lastmod></url>`).join('')}</urlset>
`);
console.log(`Built 2 pages with ${shown.length} client projects and ${github.length} from GitHub`);
