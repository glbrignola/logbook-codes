import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { buildResult } from '../app/logic.js';
import { FAMILIES, GROUND, FLIGHT, SOLO, ACS } from '../app/data.js';

const line = input => buildResult(input).lines.join(', ');
const codes = list => list.map(c => c.code);
const all = [...GROUND, ...[...FLIGHT, ...SOLO].flatMap(g => g.items)];

test('example 1: ground effect and landings, pre-solo', () => {
  const input = { lesson: 'presolo', picked: ['g-ground-effect', 'f-landing'] };
  assert.equal(line(input), '61.87(d)(3), 61.105(b)(8,10), 61.107(b)(1)(iv), 61.109(a)');
  assert.deepEqual(codes(buildResult(input).suggestions), ['61.87(d)(2)', '61.87(d)(6)', '61.87(d)(7)']);
});

test('example 2: solo at a towered airport, only once every condition is confirmed', () => {
  const input = { lesson: 'solo', picked: ['s-tower'] };
  const confirmed = [0, 1, 2, 3].map(i => `s-tower:${i}`);
  assert.equal(line({ ...input, confirmed }), '61.109(a)(5)(iii)');
  assert.equal(line({ ...input, confirmed: confirmed.slice(1) }), '61.109(a)(5)');
});

test('example 3: stall, steep turns, VOR and crosswind landings, pre-solo', () => {
  const input = { lesson: 'presolo', picked: ['f-stall-on', 'f-steep', 'f-vor', 'f-xw-landing'] };
  assert.equal(line(input), '61.87(d)(3,6,10), 61.105(b)(4,8,11), 61.107(b)(1)(iv,v,vii,viii), 61.109(a)');
  assert.deepEqual(codes(buildResult(input).suggestions), ['61.87(d)(2)', '61.87(d)(4)', '61.87(d)(7)', '61.105(b)(10)']);
});

test('removing and adding codes changes the line', () => {
  const input = { lesson: 'presolo', picked: ['f-steep'], added: ['knowledge:10', 'presolo:4'], removed: ['presolo:4'] };
  assert.equal(line(input), '61.105(b)(10), 61.107(b)(1)(v), 61.109(a)');
});

test('pre-solo codes disappear after solo', () => {
  assert.equal(line({ lesson: 'postsolo', picked: ['f-landing'] }), '61.105(b)(8), 61.107(b)(1)(iv), 61.109(a)');
});

test('a ground-only lesson logs no flight experience', () => {
  assert.equal(line({ lesson: 'presolo', picked: ['g-weather'] }), '61.105(b)(6)');
});

test('a detailed night code replaces the general one', () => {
  const r = { lesson: 'postsolo', picked: ['f-night', 'f-night-xc'], confirmed: ['f-night-xc:0'] };
  assert.match(line(r), /61\.109\(a\)\(2\)\(i\)$/);
  assert.doesNotMatch(line(r), /61\.109\(a\)\(2\),/);
});

test('flight choices of another lesson type are ignored', () => {
  assert.equal(line({ lesson: 'solo', picked: ['f-landing'] }), '');
});

test('every code used in the lists has a description, and ids are unique', () => {
  assert.equal(new Set(all.map(a => a.id)).size, all.length);
  for (const a of all) {
    for (const source of [a, a.suggest || {}]) {
      for (const family of Object.keys(FAMILIES)) {
        for (const item of source[family] || []) assert.ok(FAMILIES[family].items[item], `${a.id} ${family} ${item}`);
      }
    }
    for (const code of a.acs) assert.ok(ACS[code], `${a.id} ${code}`);
  }
});

test('publishing finds the version line in both files', () => {
  for (const f of ['version.js', 'sw.js']) {
    const text = readFileSync(new URL(`../app/${f}`, import.meta.url), 'utf8');
    assert.equal(text.split("VERSION = 'dev'").length, 2, f);
  }
});

test('the offline cache holds every app file', () => {
  const sw = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
  for (const f of readdirSync(new URL('../app', import.meta.url), { recursive: true, withFileTypes: true })) {
    if (f.isFile() && f.name !== 'sw.js') assert.ok(sw.includes(f.name), `${f.name} missing in sw.js`);
  }
});
