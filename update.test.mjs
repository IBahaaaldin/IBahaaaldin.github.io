import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { kind, pick, skillsIn } from './update.mjs';

const settings = { user: 'me', show: 2, hide: ['hero-*', 'Me'], text: { known: { en: 'Known' } } };
const repo = (name, day, extra = {}) => ({ name, pushed_at: `2026-01-${day}T00:00:00Z`, description: 'A long enough description', ...extra });

test('shows the newest projects first, up to the limit', () => {
  assert.deepEqual(pick([repo('a', '01'), repo('b', '03'), repo('c', '02')], settings).map((r) => r.repo), ['b', 'c']);
});
test('never shows private, forked, archived or hidden projects', () => {
  const list = [repo('p', '09', { private: true }), repo('f', '09', { fork: true }), repo('x', '09', { archived: true }), repo('hero-car', '09'), repo('me', '09'), repo('ok', '01')];
  assert.deepEqual(pick(list, settings).map((r) => r.repo), ['ok']);
});
test('needs a description or our own text', () => {
  assert.deepEqual(pick([repo('empty', '05', { description: null }), repo('known', '04', { description: null })], settings).map((r) => r.repo), ['known']);
});

test('finds skills from the main language and the packages', () => {
  const tech = { Swift: { language: 'Swift' }, Express: { packages: ['express'] }, Vite: { packages: ['vite'] }, Go: { language: 'Go' } };
  assert.deepEqual(skillsIn([{ language: 'Swift' }, { language: 'HTML', package: { dependencies: { express: '1' }, devDependencies: { vite: '1' } } }], tech), ['Swift', 'Express', 'Vite']);
  assert.deepEqual(skillsIn([{ language: null }], tech), []);
});
test('accepts only real png and svg icons of a sensible size', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  assert.equal(kind(png), 'png');
  assert.equal(kind(Buffer.from('<?xml version="1.0"?>\n<svg xmlns="x"/>')), 'svg');
  assert.equal(kind(Buffer.from('<html><svg/></html>')), null);
  assert.equal(kind(Buffer.concat([png, Buffer.alloc(400_001)])), null);
});

test('the drawing network has a word for everything it knows, in both languages', async () => {
  const { names } = await import('./vendor/doodles.js');
  const { text } = JSON.parse(await readFile(new URL('data/site.json', import.meta.url)));
  for (const lang of ['en', 'ar']) assert.equal(new Set(text[lang].doodle.things).size, names.length);
});
