// Refreshes data/github.json with the newest public GitHub projects.
// Runs every day from .github/workflows. Settings are under "github" in data/site.json.
import { readFileSync, writeFileSync } from 'node:fs';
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

async function main() {
  const file = new URL('data/site.json', import.meta.url);
  const out = new URL('data/github.json', import.meta.url);
  const site = JSON.parse(readFileSync(file, 'utf8'));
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
  const next = JSON.stringify(list, null, 2);
  if (next === readFileSync(out, 'utf8').trim()) return console.log('No changes');
  writeFileSync(out, next + '\n');
  site.updated = new Date().toISOString().slice(0, 10);
  writeFileSync(file, JSON.stringify(site, null, 2) + '\n');
  console.log('Updated:', list.map((r) => r.repo).join(', '));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // If GitHub is unreachable, keep the last good list and still publish the site.
  main().catch((e) => console.log(`::warning::Kept the last project list. ${e.message}`));
}
