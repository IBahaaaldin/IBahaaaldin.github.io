// Refreshes the parts of the site that come from GitHub: the newest public projects
// (data/github.json), their icons (img/icons) and the skills they use (data/found.json).
// Runs every day from .github/workflows. Settings are under "github" in data/site.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const matches = (name, rule) => (rule.endsWith('*') ? name.toLowerCase().startsWith(rule.slice(0, -1).toLowerCase()) : name.toLowerCase() === rule.toLowerCase());

// Public, own, active projects that have something to say, newest first.
export function pick(repos, settings) {
  return repos
    .filter((r) => !r.private && !r.fork && !r.archived)
    .filter((r) => !settings.hide.some((rule) => matches(r.name, rule)))
    .filter((r) => settings.text[r.name] || (r.description ?? '').trim().length >= 15)
    .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at))
    .slice(0, settings.show)
    .map((r) => ({ repo: r.name, description: (r.description ?? '').trim(), url: `https://github.com/${settings.user}/${r.name}`, pushed: r.pushed_at.slice(0, 10) }));
}

// Skills a project proves: its main language, and the packages it depends on.
export function skillsIn(repos, tech) {
  const used = new Set(repos.flatMap((r) => Object.keys({ ...r.package?.dependencies, ...r.package?.devDependencies })));
  const spoken = new Set(repos.map((r) => r.language));
  return Object.keys(tech).filter((name) => (tech[name].language && spoken.has(tech[name].language)) || tech[name].packages?.some((p) => used.has(p)));
}

// png or svg, judged by the file itself and not by its name.
export function kind(bytes) {
  if (bytes.length > 400_000) return null;
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  return /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(bytes.toString('utf8')) ? 'svg' : null;
}

const ICONS = ['icon.svg', 'icon.png', 'logo.svg', 'logo.png', 'assets/icon.svg', 'assets/icon.png', 'public/icon.svg', 'public/icon.png', 'public/favicon.svg', 'docs/icon.png'];
const raw = async (user, repo, path) => {
  const res = await fetch(`https://raw.githubusercontent.com/${user}/${repo}/HEAD/${path}`);
  return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
};

// Saves an icon for each shown project that has none here yet but keeps one in its own repository.
export async function icons(user, list) {
  const at = (repo, x) => new URL(`img/icons/${repo}.${x}`, import.meta.url);
  const added = [];
  for (const { repo } of list) {
    if (['webp', 'svg', 'png'].some((x) => existsSync(at(repo, x)))) continue;
    for (const path of ICONS) {
      const bytes = await raw(user, repo, path);
      const type = bytes && kind(bytes);
      if (!type) continue;
      writeFileSync(at(repo, type), bytes);
      added.push(repo);
      break;
    }
  }
  return added;
}

export async function skills(user, repos, tech) {
  const read = async (r) => {
    try { return { ...r, package: JSON.parse(await raw(user, r.name, 'package.json')) }; } catch { return r; }
  };
  return skillsIn(await Promise.all(repos.map(read)), tech);
}

const load = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, import.meta.url), 'utf8'));
const save = (name, value) => writeFileSync(new URL(`data/${name}.json`, import.meta.url), JSON.stringify(value, null, 2) + '\n');

async function main() {
  const site = load('site');
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'portfolio-updater' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const repos = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/users/${site.github.user}/repos?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const batch = await res.json();
    repos.push(...batch);
    if (batch.length < 100) break;
  }

  const list = pick(repos, site.github);
  if (!list.length) throw new Error('GitHub returned no projects to show');
  const shown = repos.filter((r) => list.some((l) => l.repo === r.name));
  const next = { github: list, found: await skills(site.github.user, shown, load('tech')) };
  const added = await icons(site.github.user, list);
  const changed = Object.keys(next).filter((name) => JSON.stringify(next[name]) !== JSON.stringify(load(name)));
  if (!changed.length && !added.length) return console.log('No changes');
  changed.forEach((name) => save(name, next[name]));
  save('site', { ...site, updated: new Date().toISOString().slice(0, 10) });
  console.log('Updated:', [...changed, ...added.map((r) => `icon for ${r}`)].join(', '));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // If GitHub is unreachable, keep the last good list and still publish the site.
  main().catch((e) => console.log(`::warning::Kept the last project list. ${e.message}`));
}
