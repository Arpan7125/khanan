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

test('questions a reviewer found answered wrongly', () => {
  for (const [q, id, at] of [
    ['How long does a mining lease last?', 'mmdr-8a', '8A(2)'], ['How long does a coal mining lease last?', 'mmdr-8', '8(2)'],
    ['Hours in a week?', 'osh-25', '25(1)(b)'], ['How many hours can I work underground?', 'osh-25', '25(1), proviso (i)'],
    ['Can I sell my mining lease?', 'mmdr-12a', '12A(2)'], ['Time limit to report a death?', 'osh-10', '10(1)'],
    ['Can a 16 year old work?', 'osh-70', '70(2)'], ['Maximum area for a coal lease?', 'mmdr-6', '6(1)(b)'],
    ['Fine for mining without a licence?', 'mmdr-21', '21(1)'], ['Can I appeal a cancelled lease?', 'mmdr-30', ''],
    ['How do I apply for a mining lease?', 'mmdr-10', '10(1)'], ['What is a mine?', 'osh-2', '2(1)(zl)'],
    ['Will the inspector tell my employer my name if I complain?', 'osh-39', '39(3)'], ['Who makes the rules about explosives in mines?', 'osh-136', '136(i)'],
    ['Can the state set up check posts to stop illegal sand transport?', 'mmdr-23c', '23C(2)(a)'], ['Who counts as family of a worker?', 'osh-2', '2(1)(x)'],
    ['Is fencing of abandoned pits required?', 'osh-136', '136(za)'], ['Can I refuse to go down if the roof looks unsafe?', 'osh-14', '14(2)'],
    ['How many days of work before paid leave?', 'osh-32', '32(1)(i)'], ['Can the owner be his own manager?', 'osh-67', '67(1), proviso'],
    ['The contractor left without paying our wages', 'osh-55', ''], ['Is an open cast quarry a mine?', 'osh-2', '2(1)(zl)(iv)'],
  ]) {
    const r = ask(q).results[0];
    assert.equal(r?.s.id, id, q);
    if (at) assert.ok(r.best.some((i) => r.parts.find((p) => p.i === i).where === `section ${at}`), `${q}: ${r.best.map((i) => r.parts.find((p) => p.i === i).where)}`);
  }
  for (const q of ['How do I register a trade union?', 'How do I apply for a job in Coal India?', 'Which state produces the most iron ore?', 'How much will I be paid per acre when my land is acquired for a coal mine?']) assert.equal(ask(q).kind, 'none', q);
  for (const q of ['Can trade unions send a member to the safety committee?', 'Can a UK company get a mining lease?', 'What happens to traffic in a mine?']) assert.notEqual(ask(q).reason, 'outside', q);
  assert.ok(notes('How many hours can a miner work?', ask('How many hours can a miner work?').results).some((n) => /left to government rules/.test(n.text)));
});

test('numbers in ordinary sentences are not section numbers', () => {
  for (const [q, id] of [['What does section 25 of the OSH Code say?', 'osh-25'], ['section 5 of MMDR', 'mmdr-5'], ['Section 21 in MMDR Act', 'mmdr-21'], ['section 23-A mmdr', 'mmdr-23a'], ['s. 12A of the MMDR Act', 'mmdr-12a']]) assert.deepEqual(ids(q), [id], q);
  for (const q of ['What is a miner\'s 8 hour shift?', 'worker’s 12 hour day', 'company\'s 20 year lease']) assert.notEqual(ask(q).kind, 'section', q);
});

test('places follow the numbering, with provisos and explanations named', () => {
  const where = (law, n) => places(index.sections.find((s) => s.id === `${law}-${n}`).section).map((p) => p.where);
  assert.ok(where('osh', '25').includes('section 25(3)(i)(a)'));
  assert.ok(where('osh', '25').includes('section 25(1), Explanation (b)(iv)'));
  assert.ok(where('osh', '38').includes('section 38(1)(B)(q)'));
  assert.ok(where('mmdr', '21').includes('section 21(4-A)'));
  assert.ok(where('mmdr', '6').includes('section 6(1)(b), proviso'));
  for (const w of ['(w)', '(zl)', '(zzj)', '(zzl)']) assert.ok(where('osh', '2').includes(`section 2(1)${w}`), w);
  for (const w of ['(t), proviso (g)', '(l), proviso', '(v), second proviso', '(x), Explanation', '(zq), Explanation 2 (ii)', '(zs), proviso', '(zzj), second proviso']) assert.ok(where('osh', '2').includes(`section 2(1)${w}`), w);
  assert.equal(where('osh', '25').filter((w) => w === 'section 25(1), proviso (i)').length, 1);
  assert.ok(where('osh', '25').includes('section 25(1), second proviso (i)'));
  for (const [law, n] of [['osh', '70'], ['osh', '79'], ['mmdr', '21']]) assert.ok(where(law, n).includes(`section ${n}, Explanation`), n);
  assert.ok(where('mmdr', '6').includes('section 6(1)(c), proviso'));
  assert.ok(where('mmdr', '10a').includes('section 10A(2)(d), proviso'));
  assert.ok(where('mmdr', '8a').includes('section 8A(7A)'));
});

test('the labels agree with the indents of the labour code', () => {
  let odd = 0;
  for (const { s } of index.sections.filter((x) => x.law.id === 'osh' && x.section.kind === 'section').map((x) => ({ s: x.section }))) {
    for (const p of places(s)) {
      const inner = p.where.replace(/^section \w+/, '');
      if (!/^\(\w+\)/.test(p.text) || inner.includes(',') || /^\(\d+\)\s*\(/.test(p.text)) continue;
      if ((inner.match(/\(/g) || []).length - (/^\(\d/.test(inner) ? 1 : 0) !== s.parts[p.i][2]) odd++;
    }
  }
  assert.ok(odd <= 3, `${odd} labels disagree`);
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
