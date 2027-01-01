import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAIN } from '../web/plain.js';
import { build, search, notes, places } from '../web/search.js';
const index = build(JSON.parse(readFileSync(new URL('../web/laws.json', import.meta.url), 'utf8')));
const ask = (q) => search(index, q);
const ids = (q) => ask(q).results.map((r) => r.s.id);
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8').split('\n').filter((l) => l.includes('|')).map((l) => l.trim().split('|'));

// Each line: question | accepted sections, or none.
// questions.txt was written with the search in view; questions-unseen.txt by someone who had read only the laws.
for (const [file, first, three] of [['questions.txt', 0.94, 0.98], ['questions-unseen.txt', 0.88, 0.9]]) {
  test(`${file}: the right section comes up`, () => {
    let one = 0, top = 0;
    const list = read(`./${file}`), wrong = [];
    for (const [q, want] of list) {
      const got = ids(q), ok = want === 'none' ? [''] : want.split(',');
      const a = want === 'none' ? !got.length : ok.includes(got[0]);
      const b = want === 'none' ? a : got.slice(0, 3).some((g) => ok.includes(g));
      one += a; top += b;
      if (!b) wrong.push(`${q} -> ${got.slice(0, 3).join(', ') || 'none'} (want ${want})`);
    }
    console.log(`${file}: first ${one}/${list.length}, in the first three ${top}/${list.length}`);
    assert.ok(one / list.length >= first && top / list.length >= three, `first ${one}, three ${top} of ${list.length}\n${wrong.join('\n')}`);
  });
}

test('the exact paragraph is cited', () => {
  const r = ask('How many hours can a miner work?').results[0];
  assert.equal(r.parts.find((p) => p.i === r.best[0]).where, 'section 25(1)(a)');
  assert.equal(ask('What is the punishment for illegal mining?').results[0].parts[0].where, 'section 21(1)');
  assert.match(ask('royalty on iron ore').results[0].parts[0].where, /item 24$/);
});

test('places follow the numbering, with provisos and explanations named', () => {
  const where = (law, n) => places(index.sections.find((s) => s.id === `${law}-${n}`).section).map((p) => p.where);
  assert.ok(where('osh', '25').includes('section 25(3)(i)(a)'));
  assert.ok(where('osh', '25').includes('section 25(1), Explanation') || where('osh', '25').some((w) => /25\(1\).*Explanation/.test(w)));
  assert.ok(where('mmdr', '8a').includes('section 8A(7A)'));
});

test('a section asked for by number is opened', () => {
  assert.deepEqual(ids('section 23A of the MMDR Act'), ['mmdr-23a']);
  assert.deepEqual(ids('Section 67').sort(), ['osh-67']);
  assert.deepEqual(ids('section 10').sort(), ['mmdr-10', 'osh-10']);
  assert.equal(ask('section 999 of the OSH code').reason, 'number');
});

test('a law it does not hold is named, and ordinary words are not mistaken for one', () => {
  assert.equal(ask('income tax on royalty').reason, 'outside');
  assert.equal(ask('can you tell us about overtime').kind, 'answer');
  for (const q of ['how to cook biryani', 'train timings from ranchi to delhi', 'how many detonators can a shotfirer carry', 'who is the prime minister']) assert.equal(ask(q).kind, 'none', q);
});

test('a slip of the finger is forgiven', () => assert.equal(ids('punishment for not apointing a mine maneger')[0], 'osh-105'));

test('every plain description belongs to a section', () => {
  const known = new Set(index.sections.map((s) => s.id));
  for (const id of Object.keys(PLAIN)) assert.ok(known.has(id), id);
});

test('odd input is answered calmly', () => {
  for (const q of ['', '   ', '???', 'the of and', '(((', 'constructor', '__proto__', 'toString', 'खनन पट्टा', 'a'.repeat(5000), '<img src=x onerror=alert(1)>']) assert.equal(ask(q).kind, 'none', q);
});

test('notes say what changed and what is missing', () => {
  assert.match(notes('What does the Mines Act 1952 say?', [])[0].text, /repealed on 21 November 2025/);
  assert.match(notes('coal mines regulations 2017', [])[0].text, /separate/);
});
