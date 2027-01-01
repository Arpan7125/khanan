import { build, search, notes, words } from './search.js';
import { createPit } from './pit.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return node;
};
const TRIES = ['What is the punishment for illegal mining?', 'Can women work night shifts in a mine?', 'What is the royalty on iron ore?', 'How long does a mining lease last?'];
const askLink = (q) => `#/ask/${encodeURIComponent(q)}`;
const cited = (s) => (s.section.kind === 'schedule' ? s.section.n : `section ${s.section.n}`);
const title = (s) => (s.section.kind === 'schedule' ? s.section.n : `Section ${s.section.n}`);
let index, pit;

function marked(text, terms) {
  const set = new Set(terms), out = [];
  let plain = '';
  for (const piece of text.split(/([A-Za-z]+|\d+)/)) {
    if (/^[A-Za-z\d]/.test(piece) && set.has(words(piece)[0])) { out.push(plain, el('mark', { textContent: piece })); plain = ''; } else plain += piece;
  }
  return [...out, plain].filter(Boolean);
}
const deep = (p) => Math.max(0, (p.where.match(/\(/g) || []).length - 1) + (/(proviso|Explanation)/.test(p.where) ? 1 : 0);

function paragraph(p, best, terms) {
  // The tables and lists of the schedules run on in one line; each grade or item gets its own.
  const text = /Schedule,/.test(p.where) ? p.text.replace(/ (?=\((i{1,3}|iv|a|b)\) )|(?<=[.:\w)\]]) (?=\d{1,2}\. \[?[A-Zo])/g, '\n') : p.text;
  const node = el('p', { className: `part${best ? ' best' : ''}` }, ...(best ? [el('span', { className: 'unseen', textContent: 'Closest match: ' }), ...marked(text, terms)] : [text]));
  node.style.setProperty('--deep', Math.min(3, p.text.startsWith('(') ? deep(p) : Math.max(0, deep(p) - 1)));
  return node;
}

// A short sub-section is shown whole. Of a long one: its opening, the paragraphs that matched and what they hang on.
function chosen(parts, best) {
  if (parts.length <= 5 || !best.length) return new Set(parts.map((p) => p.i));
  const show = new Set([parts[0].i]);
  for (const i of best) {
    const at = parts.findIndex((p) => p.i === i);
    show.add(i);
    for (let j = at - 1; j >= 0; j--) if (/[—:-]$/.test(parts[j].text)) { show.add(parts[j].i); break; }
    if (/—$/.test(parts[at].text)) for (let j = at + 1; j < Math.min(parts.length, at + 7); j++) show.add(parts[j].i);
  }
  return show;
}

function texts(result, terms) {
  const box = el('div', { className: 'text' });
  const render = (all) => {
    const show = all ? new Set(result.parts.map((p) => p.i)) : chosen(result.parts, result.best);
    const nodes = [];
    let skipped = false;
    for (const p of result.parts) {
      if (!show.has(p.i)) { skipped = true; continue; }
      if (skipped) nodes.push(el('p', { className: 'gapline', textContent: '[…]' }));
      skipped = false;
      nodes.push(paragraph(p, result.best.includes(p.i), terms));
    }
    if (skipped) nodes.push(el('p', { className: 'gapline', textContent: '[…]' }));
    box.replaceChildren(...nodes);
    return show.size < result.parts.length;
  };
  return { box, cut: render(false), render };
}

function copyButton(text) {
  const button = el('button', { type: 'button', textContent: 'Copy the citation' });
  button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; } catch { button.textContent = text; }
    setTimeout(() => { button.textContent = 'Copy the citation'; }, 4000);
  });
  return button;
}
const pdfLink = (law, page) => el('a', { href: `${law.pdf}#page=${page}`, target: '_blank', rel: 'noopener noreferrer', textContent: `Official PDF, page ${page}` });

function card(result, terms, first) {
  const { s } = result;
  const lead = result.parts.find((p) => p.i === result.best[0]) || result.parts[0];
  const where = result.best.length ? lead.where : title(s);
  const { box, cut, render } = texts(result, terms);
  const more = cut && el('button', { type: 'button', textContent: 'Show the full passage' });
  if (more) more.addEventListener('click', () => { render(true); more.remove(); box.tabIndex = -1; box.focus({ preventScroll: true }); });
  return el('article', { className: `found ${s.law.id}${first ? ' first' : ''}` },
    el('header', {}, el('h2', { textContent: s.section.title }), el('p', { textContent: `${s.law.short}, ${where}` })),
    el('div', {}, box, el('div', { className: 'acts' }, more,
      el('a', { href: `#/read/${s.id}`, textContent: `Read all of ${title(s)}` }), pdfLink(s.law, lead.page), copyButton(`${s.law.name}, ${where}`))));
}

const noteBox = (n) => el('p', { className: 'note' }, n.text, ...(n.url ? [' ', el('a', { href: n.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Source (DGMS)' })] : []));

function answer(question) {
  $('q').value = question;
  const found = search(index, question);
  pit.light(found.results.map((r) => r.s.id));
  const info = notes(question, found.results).map(noteBox);
  document.title = `${question.slice(0, 70)} | Khanan`;
  if (found.kind === 'none') {
    const why = {
      number: `There is no section ${found.number} in ${/mmdr|osh/i.test(question) ? 'that law' : 'these two laws'}.`,
      empty: 'Please ask with a few more words, for example “Who pays for a worker’s medical check-up?”',
      words: 'I could not find this in the two laws.',
      outside: `“${found.outside}” is a matter for other laws, which Khanan does not hold.`,
    }[found.reason];
    $('status').textContent = why + (found.missing?.length ? ` No section here covers ${found.missing.slice(0, 3).map((w) => `“${w}”`).join(', ')}.` : '');
    $('view').replaceChildren(...info, el('div', { className: 'page' },
      el('p', { textContent: 'Khanan covers mining leases, licences, royalty and illegal mining, and the safety, hours, leave and health of mine workers. It does not hold tax, labour-wage or company law, or the detailed mining rules.' }),
      el('ul', {}, ...TRIES.map((t) => el('li', {}, el('a', { href: askLink(t), textContent: t }))))));
    return;
  }
  const n = found.results.length;
  $('status').textContent = found.kind === 'guess' ? 'I am not sure the two laws answer this. These sections come closest.' : found.kind === 'section' ? (n === 1 ? 'Here is the section you named.' : 'Both laws have a section with this number.') : n === 1 ? 'One passage found.' : `${n} passages found, closest first.`;
  const [top, ...rest] = found.results.map((r, i) => card(r, found.terms, i === 0));
  $('view').replaceChildren(top, ...info, ...rest);
}

function read(id) {
  const s = index.sections.find((x) => x.id === id);
  if (!s) return lost();
  const at = index.sections.indexOf(s), near = [index.sections[at - 1], index.sections[at + 1]].map((x) => (x?.law === s.law ? x : null));
  document.title = `${title(s)}, ${s.law.short} | Khanan`;
  $('view').replaceChildren(el('article', { className: `page ${s.law.id}` },
    el('p', { className: 'where', textContent: `${s.law.name}, ${cited(s)}` }),
    el('h1', { tabIndex: -1, textContent: s.section.title }),
    ...s.parts.map((p) => paragraph(p, false, [])),
    el('div', { className: 'acts' }, pdfLink(s.law, s.section.page), copyButton(`${s.law.name}, ${cited(s)}`),
      near[0] && el('a', { href: `#/read/${near[0].id}`, textContent: `Previous: ${title(near[0])}` }),
      near[1] && el('a', { href: `#/read/${near[1].id}`, textContent: `Next: ${title(near[1])}` }))));
}

function contents() {
  document.title = 'The laws | Khanan';
  const laws = [...new Set(index.sections.map((s) => s.law))];
  $('view').replaceChildren(el('div', { className: 'page whole' }, el('h1', { textContent: 'The two laws' }), el('div', { className: 'two' }, ...laws.map((law) => {
    const chapters = Map.groupBy ? Map.groupBy(law.sections, (x) => x.chapter) : law.sections.reduce((m, x) => m.set(x.chapter, [...(m.get(x.chapter) || []), x]), new Map());
    return el('section', { className: law.id }, el('h2', { textContent: law.short }), el('p', { textContent: `${law.name}. ${law.edition}.` }),
      ...[...chapters].map(([name, list]) => el('details', {}, el('summary', { textContent: nice(name) }),
        el('ul', {}, ...list.map((x) => el('li', {}, el('a', { href: `#/read/${index.sections.find((s) => s.section === x).id}` }, el('b', { textContent: x.n.replace(' Schedule', '') }), el('span', { textContent: x.title }))))))));
  }))));
}
const nice = (name) => {
  const [chapter, rest] = name.includes(': ') ? name.split(': ') : ['', name];
  const low = rest.toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/inter-state/, 'inter-State');
  return chapter ? `${chapter.replace('CHAPTER', 'Chapter')}: ${low}` : low;
};

function about() {
  document.title = 'About | Khanan';
  const p = (text) => el('p', { textContent: text });
  $('view').replaceChildren(el('div', { className: 'page' }, el('h1', { textContent: 'How Khanan answers' }),
    p('Khanan looks through 218 sections and schedules and shows the paragraphs that fit your question. No AI model writes the answers, so it cannot make one up. It can still pick the wrong section, so read the passage and the ones around it.'),
    p('The search runs in your browser. Your question is not sent to a server.'),
    el('h2', { textContent: 'What it holds' }),
    el('ul', {}, ...[...new Set(index.sections.map((s) => s.law))].map((law) => el('li', {}, `${law.name}. ${law.edition}. ${law.about} `, el('a', { href: law.pdf, target: '_blank', rel: 'noopener noreferrer', textContent: 'Official PDF' })))),
    el('h2', { textContent: 'What it leaves out' }),
    p('Rules, regulations and notifications made under these laws, state rules for sand and other minor minerals, and every other law. The opening titles of the two Acts and the footnotes of the official copies are left out too. Where a section says “as may be prescribed”, the detail is in those rules.'),
    p('The Mines Act, 1952 was repealed when the OSH Code came into force on 21 November 2025, so Khanan searches the Code instead.'),
    el('h2', { textContent: 'Where it comes from' }),
    p('The idea began as a team’s mining-law chatbot, which won the internal round of Smart India Hackathon in 2024. This version was built new in January 2027 by Arpan Mukherjee with help from AI. It is not the code shown in 2024.')));
}
function lost() {
  $('status').textContent = 'That page does not exist.';
  $('view').replaceChildren(el('div', { className: 'page' }, el('p', {}, el('a', { href: '#/', textContent: 'Ask a question' }))));
}

function route(event) {
  if (location.hash && !location.hash.startsWith('#/')) return;
  const [, page = '', ...rest] = location.hash.split('/');
  let arg = rest.join('/');
  try { arg = decodeURIComponent(arg); } catch { /* a broken link is read as it stands */ }
  arg = arg.trim();
  document.body.className = page === 'ask' && arg ? 'asked' : ['read', 'laws', 'about'].includes(page) ? 'reading' : '';
  $('status').textContent = '';
  for (const a of document.querySelectorAll('nav a')) { if (a.hash === `#/${page}`) a.ariaCurrent = 'page'; else a.ariaCurrent = null; }
  if (page === 'ask' && arg) answer(arg);
  else if (page === 'read') read(arg);
  else if (page === 'laws') contents();
  else if (page === 'about') about();
  else {
    document.title = 'Khanan: ask India’s mining laws';
    $('view').replaceChildren();
    if (event) $('q').value = '';
    pit.light([]);
    if (page && page !== 'ask') lost();
  }
  if (event) {
    scrollTo(0, 0);
    const h = $('view').querySelector('h1');
    if (page === 'ask' && document.activeElement?.id !== 'q' && !$('form').contains(document.activeElement)) { $('status').tabIndex = -1; $('status').focus({ preventScroll: true }); }
    if (h && page !== 'ask') { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) { $('status').textContent = 'Type a question first.'; $('q').focus(); return; }
  if (!index) { history.replaceState(null, '', askLink(q)); $('status').textContent = 'Loading the two laws. Your answer comes next.'; return; }
  if (location.hash === askLink(q)) route(); else location.hash = askLink(q);
});
$('tries').append(...TRIES.map((t) => el('li', {}, el('a', { href: askLink(t), textContent: t }))));
document.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); if ($('ask').offsetParent === null) location.hash = '#/'; setTimeout(() => $('q').focus(), 60); });
const resting = $('pitnote').textContent;

if (location.hash.startsWith('#/')) $('status').textContent = 'Loading the two laws.';
try {
  const reply = await fetch('laws.json');
  if (!reply.ok) throw new Error(reply.status);
  index = build(await reply.json());
  pit = createPit($('pit'), index.sections, {
    pick: (s) => { location.hash = `#/read/${s.id}`; },
    hover: (s) => { $('pitnote').textContent = s ? `${s.law.short}, ${title(s)}: ${s.section.title}` : resting; },
  });
  addEventListener('hashchange', route);
  route();
} catch {
  $('status').textContent = 'The laws could not be loaded. Check your connection and load the page again.';
}
