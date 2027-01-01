// The stored laws: complete, in order, and right where a slip would do most harm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { laws } = JSON.parse(readFileSync(new URL('../web/laws.json', import.meta.url), 'utf8'));
const [mmdr, osh] = laws;
const text = (law, n) => law.sections.find((s) => s.n === n).parts.map((p) => p[0]).join('\n');

test('every section is there, once, in order and with text', () => {
  assert.deepEqual(osh.sections.filter((s) => s.kind === 'section').map((s) => +s.n), Array.from({ length: 143 }, (_, i) => i + 1));
  const base = [...new Set(mmdr.sections.filter((s) => s.kind === 'section').map((s) => parseInt(s.n, 10)))];
  assert.deepEqual(base, Array.from({ length: 33 }, (_, i) => i + 1));
  for (const n of ['4A', '4B', '6A', '8A', '8B', '9A', '9B', '9C', '10A', '10B', '10BA', '10C', '11A', '11B', '11C', '11D', '12A', '13A', '15A', '15B', '17A', '18A', '18B', '20A', '23A', '23B', '23C', '24A', '30A', '30B', '30C']) {
    assert.equal(mmdr.sections.filter((s) => s.n === n).length, 1, n);
  }
  assert.equal(mmdr.sections.filter((s) => s.kind === 'schedule').length, 8);
  for (const law of laws) for (const s of law.sections) {
    assert.ok(s.title && s.parts.length, s.n);
    for (const [t, page] of s.parts) assert.ok(t.trim() && page >= s.page, `${law.id} ${s.n}`);
  }
});

test('figures that matter match the official PDFs', () => {
  assert.match(text(mmdr, '21'), /five years and with fine which may extend to five lakh rupees per hectare/);
  assert.match(text(mmdr, '8A'), /all mining leases shall be granted for the period of fifty years/);
  assert.match(text(osh, '25'), /eight hours in a day/);
  const royalty = text(mmdr, 'Second Schedule');
  for (const row of [/24\. Iron Ore.*Fifteen per cent/, /11\. Chromite: Fifteen per cent/, /13\. Copper: Four point six two per cent/, /\(i\)Primary: Four per cent of London Bullion/, /By-product Gold: Three point three per cent/, /L\.D\. Grade.*: Ninety rupees per tonne; \(ii\)Others: Eighty rupees/, /Above 25 per cent P2O5: Twelve and half per cent/]) assert.match(royalty, row);
});

test('each grade keeps its own rate', () => {
  const royalty = text(mmdr, 'Second Schedule');
  for (const row of [/\(i\) Apatite: Five per cent/, /\(a\) Above 25 per cent P2O5: Twelve and half/, /10A\. Cobalt: \(i\) Primary: Four.*\(ii\) By-product: Two/, /\(iii\) Osmium: Four per cent of Osmium-Preis/]) assert.match(royalty, row);
  assert.match(text(mmdr, 'First Schedule'), /1\. Asbestos\. 2\. Bauxite\. 3\. Chrome ore\. 4\. Copper/);
  assert.match(text(osh, 'Third Schedule'), /Toxic nephritis\.$/);
  assert.match(text(mmdr, '4A'), /\[Omitted\]/);
  assert.match(osh.sections.find((s) => s.n === '67').chapter, /Part IV: MINES/);
});

test('no royalty item has lost its rate, apart from coal, which has none in the table', () => {
  const rows = mmdr.sections.find((s) => s.n === 'Second Schedule').parts.map((p) => p[0]).filter((t) => /^\d+/.test(t) && !/^\d+\. \*+Rates/.test(t));
  assert.equal(rows.length, 75);
  for (const row of rows) assert.ok(/per ?cent|rupees per tonne/i.test(row) || row.startsWith('10. Coal'), row);
});

test('no footnotes of the official edition leaked into the law', () => {
  for (const law of laws) for (const s of law.sections) for (const [t] of s.parts) if (!t.startsWith('Repealed by')) assert.doesNotMatch(t, /\b(Subs|Ins)\. by Act|w\.e\.f\./, `${law.id} ${s.n}`);
});
