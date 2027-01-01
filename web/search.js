// Finds the paragraphs of the two laws that answer a question. No AI model and no server: it ranks
// the official text (BM25), and says "not found" when the question's words are not really covered.

import { PLAIN } from './plain.js';

const STOP = new Set(`a an the is are was were be been being am do does did doing done have has had having i me my we our you your he she it its they them their
this that these those what which who whom whose when where why how if then than so to of in on at by for from with without about into over under as and or not no nor
can could shall should will would may might must need needs there here any some all each every other such only own same too very just also get gets got let per
tell explain please know want give say says said mean means meant happen happens law laws act code rule legal legally allowed allow permitted many much long often
section india indian someone something anyone person people still now new use used make makes one come under between during after before out up down off again
take taken way thing things kind type types sort apply applies according question answer hi hello thanks able go going put keep run old list name names show give best way want wants find using whether`.split(/\s+/));

// Everyday words and the words the laws use for them.
const SAME = {
  salary: 'wages', pay: 'wages paid payment', payment: 'paid payable', wage: 'wages', earn: 'wages', overtime: 'overtime extra', ot: 'overtime',
  fine: 'penalty fine punishable', penalty: 'penalty fine punishable imprisonment', punishment: 'punishable imprisonment penalty fine', punish: 'punishable penalty', fined: 'fine penalty',
  jail: 'imprisonment', prison: 'imprisonment', jailed: 'imprisonment', arrest: 'cognizable imprisonment',
  illegal: 'unlawful contravention contravenes lawful', illegally: 'contravention contravenes lawful', steal: 'lawful unlawful', theft: 'lawful',
  child: 'adolescent eighteen child', children: 'adolescent eighteen child', minor: 'minor adolescent eighteen', minors: 'adolescent eighteen', teenager: 'adolescent eighteen', age: 'age years', young: 'adolescent eighteen', '18': 'eighteen', '17': 'eighteen adolescent', '16': 'sixteen adolescent',
  woman: 'women', lady: 'women', ladies: 'women', female: 'women', girl: 'women', girls: 'women',
  doctor: 'medical practitioner', hospital: 'medical ambulance', checkup: 'medical examination', health: 'health', sick: 'disease sickness', illness: 'disease', ill: 'disease',
  die: 'death', dies: 'death', dead: 'death dead', died: 'death', killed: 'death', fatal: 'death', kill: 'death', hurt: 'injury bodily', injured: 'injury injured', injury: 'injury injured',
  boss: 'employer owner manager', company: 'company employer owner', worker: 'worker employee employed', workers: 'worker employee employed', staff: 'employee worker', labourer: 'worker', miner: 'worker mine', miners: 'worker mine', employee: 'employee worker', job: 'employment',
  holiday: 'holiday holidays leave rest', holidays: 'holiday holidays leave', vacation: 'leave', leave: 'leave', break: 'interval intervals rest', breaks: 'interval intervals rest', rest: 'rest interval holiday', dayoff: 'holiday', off: 'holiday',
  night: 'night beyond', toilet: 'latrine urinal latrines', toilets: 'latrine urinal latrines', bathroom: 'washing latrine bathing', water: 'water drinking', food: 'canteen', canteen: 'canteen', creche: 'creche', ambulance: 'ambulance',
  tax: 'royalty', royalties: 'royalty', rent: 'rent', fee: 'fee fees', fees: 'fee fees',
  duration: 'period', term: 'period', validity: 'period', valid: 'period', expire: 'expiry period', expires: 'expiry period', length: 'period', renew: 'renewal renewed', renewed: 'renewal renewed', renewal: 'renewal renewed', extend: 'extension extended', extended: 'extension extended',
  size: 'area', area: 'area', land: 'land area', largest: 'maximum', biggest: 'maximum', maximum: 'maximum exceeding exceed more', most: 'maximum', limit: 'maximum exceed limit', limits: 'maximum exceed limits', minimum: 'minimum less',
  cancel: 'termination terminate determine', cancelled: 'termination terminated', revoke: 'termination revocation', terminate: 'termination terminate', terminated: 'termination terminated', lapse: 'lapse', stop: 'prohibit stop discontinue', close: 'closure cessation', closing: 'cessation closure', closes: 'cessation closure', shut: 'closure cessation', stopped: 'discontinued discontinuance',
  sell: 'sale sell', selling: 'sale', buy: 'acquire purchase', transfer: 'transfer', bid: 'auction bidding', auction: 'auction', auctioned: 'auction', bidding: 'auction bidding',
  permission: 'permission licence approval', licence: 'licence', license: 'licence', licences: 'licence', licenses: 'licence', permit: 'permit licence', lease: 'lease', start: 'commencement commence', starting: 'commencement', open: 'commencement opening', opening: 'commencement opening', begin: 'commencement',
  report: 'notice report', inform: 'notice inform', notify: 'notice', tell: 'notice', accident: 'accident', accidents: 'accident', emergency: 'emergency', explosion: 'explosion dangerous occurrence', blast: 'explosion blasting',
  danger: 'danger dangerous', dangerous: 'danger dangerous', unsafe: 'danger dangerous imminent', risk: 'danger risk', refuse: 'imminent danger', safe: 'safety safe', safety: 'safety',
  inspector: 'inspector facilitator', inspection: 'inspection inspector facilitator', inspect: 'inspection inspect', dgms: 'chief inspector facilitator', search: 'search',
  complain: 'complaint', complaint: 'complaint', court: 'court', judge: 'court', appeal: 'appeal revision', fund: 'fund foundation', dmf: 'district foundation', nmet: 'exploration trust', nmedt: 'exploration trust', village: 'affected', villagers: 'affected', community: 'affected', locals: 'affected', tribal: 'tribal scheduled', tribals: 'tribal scheduled',
  underground: 'below ground', belowground: 'below ground', sand: 'sand', explore: 'prospecting exploration reconnaissance', exploration: 'exploration prospecting reconnaissance', exploring: 'prospecting exploration', survey: 'survey geological', gsi: 'geological',
  lie: 'false', fake: 'false forged', forged: 'forged false', false: 'false', falsify: 'false falsification', paperwork: 'register records', record: 'register records', records: 'register records', register: 'register registration', registration: 'registration', obstruct: 'obstruct obstruction', blocking: 'obstruct obstruction', stopping: 'obstruct obstruction',
  insurance: 'compensation', compensation: 'compensation', contractor: 'contractor contract', contractors: 'contractor contract', migrant: 'migrant', travel: 'journey', helmet: 'protective equipment', helmets: 'protective equipment', ppe: 'protective equipment', equipment: 'equipment', truck: 'vehicle', trucks: 'vehicle', seize: 'seized confiscated', seized: 'seized confiscated', confiscate: 'seized confiscated', confiscated: 'seized confiscated',
  foreigner: 'national citizen indian', foreign: 'national citizen indian', foreigners: 'national citizen indian', eligible: 'national company restrictions', committee: 'committee', incharge: 'manager', supervise: 'manager supervision', qualification: 'qualifications', union: 'union', daily: 'day', weekly: 'week', hours: 'hours', hour: 'hours', shift: 'shift', shifts: 'shift',
  aluminium: 'bauxite aluminium', critical: 'critical', strategic: 'strategic', uranium: 'uranium', nuclear: 'atomic', atomic: 'atomic', petroleum: 'petroleum mineral oils', oil: 'oils petroleum', gas: 'gas petroleum', reclaim: 'rehabilitation reclamation', restore: 'rehabilitation reclamation restoration', environment: 'environment pollution', pollution: 'pollution', trees: 'trees vegetation', forest: 'flora forest',
  define: 'means', definition: 'means', meaning: 'means', repealed: 'repealed repeal', replaced: 'repealed repeal',
};

// An index made by hand: common subjects and the place that settles them, down to
// the paragraph where that is known. It lifts that place, the rest of the ranking still counts.
const TOPICS = [
  [/(illegal|unlawful|without (a |any )?(licen[cs]e|lease|permission|permit)).*(min(e|es|ing|erals?)|sand|transport|quarry)|(sand|mineral|mining) (mafia|theft)|steal.*(sand|mineral|coal|ore)/, 'mmdr-21(1)'],
  [/(vehicle|truck|tractor|machine|tool|equipment).*(seiz|confiscat|impound|taken away)|(seiz|confiscat|impound).*(vehicle|truck|tractor|machine|tool|equipment)/, 'mmdr-21(4)'],
  [/hours.*(day|daily|work|shift)|(how long|how many hours).*(work|shift)|working hours|hours.*miner/, 'osh-25(1)(a)'],
  [/overtime|extra (hours|wages|pay)/, 'osh-27'],
  [/(weekly|week|sunday).*(holiday|off|rest)|(holiday|day off|dayoff|days off).*week|compensatory/, 'osh-26'],
  [/(annual|paid|earned|yearly) (leave|holiday|vacation)|leave with (wages|pay)|days of leave|how much leave/, 'osh-32'],
  [/(wom[ae]n|female|girls?|lad(y|ies)).*(night|evening|7 ?p|6 ?a|work|employ|underground|mine)/, 'osh-43'],
  [/(child|minor worker|teen|under ?18|below (18|eighteen)|1[4-7][ -]?year|age limit|minimum age|young(er)? (person|people|worker)|apprentice)/, 'osh-70'],
  [/(accident|injur|death|died|killed).*(report|notice|inform|notif)|(report|notice|inform|notif).*(accident|injur|death)/, 'osh-10'],
  [/(refuse|stop|deny|leave) .*(unsafe|danger|risk)|imminent danger|(unsafe|dangerous).*(refuse|tell|complain|report)/, 'osh-14'],
  [/(manager).*(need|must|every|appoint|qualif|who)|(need|must|every|appoint).*manager/, 'osh-67'],
  [/(no|without( a)?|not appoint(ing|ed)?( a)?|fail.*appoint.*) manager/, 'osh-105'],
  [/two jobs|double employment|second job|both .*(factory|mine)|another (mine|factory|job)/, 'osh-30'],
  [/(toilet|latrine|drinking water|urinal|ventilation|lighting|clean(liness)?)/, 'osh-23'],
  [/(canteen|creche|first[- ]aid|ambulance|rest ?room|shelter|bathing|locker)/, 'osh-24'],
  [/(medical|health) (exam|check|test)/, 'osh-6'],
  [/safety (committee|officer)/, 'osh-22'],
  [/rescue|vocational training/, 'osh-72'],
  [/(false|fake|forg|falsif|lie|lying|hid(e|es|ing)|conceal).*(record|register|document|return|report|statement)|(record|register|document).*(false|fake|forg|hid|conceal)/, 'osh-98'],
  [/(breach|violat|contraven|ignor|negligen|neglect|fail).*(death|dies?|died|killed|serious|injury)|(death|dies?|killed).*(penalty|punish|fine|jail|prison|imprison)|(penalty|punish|fine|jail|prison|imprison).*(death|dies?|killed)/, 'osh-103'],
  [/obstruct|(stop|block|prevent).*inspector/, 'osh-95'],
  [/(power|can|who).*(inspect|enter|search).*(mine|site)|inspector.*(power|do|enter)/, 'osh-35'],
  [/(repeal|replac|old law|which laws)/, 'osh-143'],
  [/(open|start|begin|clos|commenc|cessation|abandon).*(mine|operation).*(notice|notif|inform|tell)|notice.*(open|start|clos|commenc|cessation)/, 'osh-5'],
  [/contract(or|ors| labour| worker).*(licen|regist)/, 'osh-47'],
  [/(how long|period|duration|years?|term|valid).*(mining )?lease(?!.*(coal|lignite|lapse|start|use))|lease.*(how long|period|duration|last|valid|years)/, 'mmdr-8a'],
  [/(coal|lignite).*lease.*(long|period|duration|years|renew)|(long|period|duration|years).*lease.*(coal|lignite)/, 'mmdr-8'],
  [/lapse|(lease|mining|production).*(not|never|n.t|without) (start|begin|commenc|us)|unused lease|(stop|discontinu).*(mining|production).*years?/, 'mmdr-4a'],
  [/(max|largest|biggest|how (much|big|large)|size|limit).*(area|lease|land|hectare|km)|area limit/, 'mmdr-6'],
  [/(who|foreign|eligib|indian national|citizen|qualif).*(get|hold|apply|own|have|eligib|grant).*(lease|concession|licen)|foreign(er|ers)?.*(lease|mine|licen)/, 'mmdr-5'],
  [/district mineral|\bdmf\b|(people|village|communit|tribal|local).*affected/, 'mmdr-9b'],
  [/exploration (and development )?trust|\bnme(d)?t\b/, 'mmdr-9c'],
  [/dead rent/, 'mmdr-9a'],
  [/transfer.*(lease|licen|concession)|(lease|licen|concession).*(transfer|sold|sell)/, 'mmdr-12a'],
  [/minor mineral.*(rule|who|state|lease|royalt)|(rule|state|lease|royalt).*minor mineral|(rule|who|state).*sand/, 'mmdr-15'],
  [/(revision|appeal|challenge|review).*(state|order|lease|concession)/, 'mmdr-30'],
  [/exploration licen[cs]e/, 'mmdr-10ba'],
  [/composite licen[cs]e/, 'mmdr-11'],
  [/special court/, 'mmdr-30b'],
  [/compound|settle.*(offence|case)/, 'mmdr-23a'],
  [/critical|strategic|atomic mineral/, 'mmdr-first-schedule'],
  [/royalt(y|ies) (rate )?(on|for|of)|rate of royalty|(how much|what).*royalt/, 'mmdr-second-schedule'],
  [/captive.*(additional amount|how much)/, 'mmdr-sixth-schedule'],
  [/captive.*(sell|sale)|(sell|sale).*captive/, 'mmdr-8 mmdr-8a'],
  [/notifiable|(list|which|what).*(occupational )?diseases?/, 'osh-third-schedule osh-12'],
];

// Ending rules are enough here; the two laws use a small and regular vocabulary.
export function stem(word) {
  let w = word;
  if (w.length > 4) w = w.replace(/(ies)$/, 'y').replace(/(sses)$/, 'ss').replace(/([^su])s$/, '$1');
  if (w.length > 6) w = w.replace(/(ational|ations?|ating|ated|ator|ate)$/, 'at').replace(/(ments?)$/, '').replace(/(ness)$/, '').replace(/ably$|able$/, '');
  if (w.length > 5) w = w.replace(/([a-z]{3})(ing|ed|er|ion)$/, '$1').replace(/(.)\1$/, '$1');
  if (w.length > 4) w = w.replace(/e$/, '').replace(/y$/, 'i');
  return w;
}
const split = (text) => text.toLowerCase().replace(/[’']s\b/g, '').replace(/(\d),(\d)/g, '$1$2').match(/[a-z]+|\d+[a-z]{0,2}/g) || [];
export const words = (text) => split(text).map(stem);

const ROMAN = /^(ix|iv|v?i{0,3}|x+(ix|iv|v?i{0,3}))$/;

// Gives every paragraph its exact place, such as "25(1)(a)", and groups them by sub-section.
export function places(section) {
  const out = [];
  let stack = [], aside = '', block = -1;
  const isList = section.title === 'Definitions';
  for (const [i, [text, page]] of section.parts.entries()) {
    const item = section.kind === 'schedule' && text.match(/^(PART [A-Z]|\d+(?:-?[A-Z])?)\b\.?/);
    const marks = [];
    let rest = text;
    for (let m; (m = rest.match(/^\((\w{1,5})\)\s*/)); rest = rest.slice(m[0].length)) marks.push(m[1]);
    let fresh = i === 0;
    if (section.kind === 'schedule') {
      const numbered = section.parts.some(([t]) => /^(PART [A-Z]|\d+\.)/.test(t));
      if (item || !numbered) { stack = item ? [item[1]] : []; fresh = true; }
      if (/^(Note|Explanation)/.test(text)) { stack = []; aside = text.startsWith('Note') ? 'notes' : 'Explanation'; fresh = true; }
    } else {
      if (/^Provided/.test(text)) aside = 'proviso';
      else if (/^Explanation/.test(text)) aside = 'Explanation';
      for (const mark of marks) {
        if (/^\d/.test(mark)) { stack = [{ kind: 'number', mark }]; aside = ''; fresh = true; continue; }
        if (aside) continue;
        const last = [...stack].reverse().find((s) => s.kind === 'letter')?.mark;
        const roman = [...stack].reverse().find((s) => s.kind === 'roman')?.mark;
        const isRoman = ROMAN.test(mark) && (mark.length > 1 ? !(mark === 'ii' && last === 'hh') : mark === 'i' ? last !== 'h' : roman === (mark === 'v' ? 'iv' : 'ix'));
        const kind = isRoman ? 'roman' : /^[A-Z]/.test(mark) ? 'capital' : 'letter';
        const at = stack.findIndex((s) => s.kind === kind);
        stack = [...(at < 0 ? stack : stack.slice(0, at)), { kind, mark }];
        if (isList && kind === 'letter') fresh = true;
      }
    }
    if (fresh) block++;
    const where = section.kind === 'schedule'
      ? `${section.n}${stack[0] ? `, ${/^PART/.test(stack[0]) ? stack[0].replace('PART', 'Part') : `item ${stack[0]}`}` : aside ? `, ${aside}` : ''}`
      : `section ${section.n}${stack.map((s) => `(${s.mark})`).join('')}${aside ? `, ${aside}` : ''}`;
    out.push({ i, text, page, block, where });
  }
  return out;
}

// True when one letter was added, lost, changed or swapped with its neighbour.
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

export function build({ laws }) {
  const blocks = [], sections = [];
  for (const law of laws) {
    for (const section of law.sections) {
      const parts = places(section);
      const s = { law, section, parts, id: `${law.id}-${section.n.replace(/\W+/g, '-').toLowerCase()}` };
      sections.push(s);
      const title = words(section.title), chapter = words(section.chapter);
      const plain = new Set(words(PLAIN[s.id] || ''));
      for (let b = 0; b <= parts.at(-1).block; b++) {
        const own = parts.filter((p) => p.block === b);
        const tf = new Map();
        const add = (list, weight) => { for (const w of list) tf.set(w, (tf.get(w) || 0) + weight); };
        add(words(own.map((p) => p.text).join(' ')), 1);
        const length = [...tf.values()].reduce((a, c) => a + c, 0);
        add(title, 2.5);
        add(chapter, 0.3);
        blocks.push({ s, parts: own, tf, length, plain, title: new Set(title) });
      }
    }
  }
  const df = new Map();
  for (const b of blocks) for (const w of new Set([...b.tf.keys(), ...b.plain])) df.set(w, (df.get(w) || 0) + 1);
  const average = blocks.reduce((a, b) => a + b.length, 0) / blocks.length;
  const rarity = (forms) => {
    const n = blocks.reduce((a, b) => a + (forms.some((w) => b.tf.has(w) || b.plain.has(w)) ? 1 : 0), 0);
    return Math.log(1 + (blocks.length - n + 0.5) / (n + 0.5));
  };
  // A word is known when a law or a plain description holds it; a slip of one letter is matched to a known word.
  const known = [...df.keys()].filter((w) => w.length > 4);
  const mend = (w) => (df.has(w) || w.length < 5 ? w : known.find((k) => k[0] === w[0] && near(k, w)) || w);
  return { blocks, sections, df, rarity, average, mend };
}

const lookup = (word) => (Object.hasOwn(SAME, word) ? SAME[word] : '');

// A question becomes a list of ideas; each idea is matched by its own word or by the law's words for it.
export function ideas(question, mend = (w) => w) {
  const list = [];
  const text = question.toLowerCase().replace(/below[- ]ground/g, 'belowground').replace(/days? off/g, 'dayoff').replace(/first[- ]aid/g, 'aid').replace(/in[- ]charge/g, 'incharge');
  for (const word of split(text)) {
    if (STOP.has(word) || (word.length < 2 && !/\d/.test(word))) continue;
    const own = mend(stem(word));
    if (list.some((g) => g.own === own)) continue;
    const other = (lookup(word) || lookup( word.replace(/s$/, '')) || '').split(' ').filter(Boolean).map(stem);
    list.push({ word, own, any: new Map([...other.map((w) => [w, 0.8]), [own, 1]]) });
  }
  return list;
}

const NUMBERED = /\b(?:section|sec|s)\.?\s*(\d{1,3}\s*-?\s*[a-z]{0,2})\b(?:\s*\((\d+[a-z]?)\))?/i;
const ORDINAL = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth)\s+schedule\b/i;
const LEAST = 0.36;
// Subjects that other laws settle. Their words also occur here, so without this list they would bring up a wrong section.
const OUTSIDE = /\b(income tax|gst|tds|customs duty|provident fund|epf|esi(c)?|gratuity|bonus|minimum wages?|maternity|divorce|marriage|passport|visa|aadhaar card|pan card|driving licen[cs]e|traffic|bail|trademark|patent|copyright|cricket|bitcoin|crypto|stock market|share price|employee'?s'? compensation|workmen'?s compensation|industrial disputes?|trade unions?|land acquisition|forest clearance|forest (conservation )?act|environmental? (clearance|impact)|msha|osha|u\.?s\.?a?\b(?<!\bus)|united states|america|australia|canada|china|south africa|nepal|pakistan|bangladesh|virginia|uk|england)\b/i;
const COMMON = new Set(['mine', 'min', 'miner', 'mineral', 'government', 'central', 'stat', 'work', 'employ', 'work', 'establish'].map(stem));

export function search(index, question, limit = 5) {
  const asked = question.slice(0, 400);
  const which = /\bmmdr\b|minerals \(development/i.test(asked) ? 'mmdr' : /\bosh\b|occupational safety,? health/i.test(asked) ? 'osh' : '';
  const number = asked.match(NUMBERED)?.[1].replace(/[\s-]/g, '').toUpperCase();
  const schedule = asked.match(ORDINAL)?.[1].toLowerCase();
  if (number || schedule) {
    const found = index.sections.filter((s) => (!which || s.law.id === which)
      && (number ? s.section.n === number : s.section.n.toLowerCase().startsWith(schedule)));
    if (found.length) return { kind: 'section', terms: [], results: found.map((s) => ({ s, parts: s.parts, best: [], score: 1 })) };
    if (number) return { kind: 'none', terms: [], results: [], reason: 'number', number };
  }

  const outside = asked.match(OUTSIDE)?.[0];
  if (outside) return { kind: 'none', terms: [], results: [], reason: 'outside', outside };
  const groups = ideas(asked.replace(/\b(mmdr|osh)\b/gi, ' '), index.mend);
  if (!groups.length) return { kind: 'none', terms: [], results: [], reason: 'empty' };
  for (const g of groups) {
    // An idea weighs by how few paragraphs hold any of its forms; one the laws never use counts as an ordinary one.
    g.weight = index.rarity([...g.any.keys()]);
    g.known = [...g.any.keys()].some((w) => index.df.has(w));
    if (!g.known) g.weight = 3.2;
    if (COMMON.has(g.own)) g.weight *= 0.35;
  }
  const total = groups.reduce((a, g) => a + g.weight, 0);
  const has = (list) => groups.some((g) => list.includes(g.own));
  const subjects = TOPICS.filter(([test]) => test.test(asked.toLowerCase())).flatMap(([, ids]) => ids.split(' ')).map((t) => ({ id: t.replace(/\(.*/, ''), at: t.match(/\(.*/)?.[0] || '' }));
  const pinned = (b) => subjects.some((t) => t.id === b.s.id && (!t.at || b.parts.some((p) => p.where.endsWith(t.at))));
  const defines = /^\W*(what|who)('s| is| are| does)\b|\b(mean|means|meaning|define|definition)\b/i.test(asked);
  const scored = [];
  for (const b of index.blocks) {
    if (which && b.s.law.id !== which) continue;
    let score = 0, covered = 0, titled = 0, plain = 0, hits = 0;
    for (const g of groups) {
      let best = 0, hit = 0;
      for (const [w, weight] of g.any) {
        if (b.plain.has(w)) plain = Math.max(plain, weight);
        const tf = b.tf.get(w);
        if (!tf) continue;
        const gain = weight * (tf * 2.2) / (tf + 1.2 * (0.35 + 0.65 * b.length / index.average));
        best = Math.max(best, gain);
        hit = Math.max(hit, weight);
      }
      const said = plain;
      plain = 0;
      score += Math.max(best, said) * g.weight + 0.9 * said * g.weight;
      covered += Math.max(hit, said) * g.weight;
      if (Math.max(hit, said) && !COMMON.has(g.own)) hits++;
      if ([...g.any.keys()].some((w) => b.title.has(w))) titled += g.weight;
    }
    if (!score) continue;
    const share = covered / total;
    score *= (0.35 + share) * (1 + 0.5 * titled / total);
    if (pinned(b)) score = score * 1.6 + total * 0.5;
    const { n, title, chapter } = b.s.section;
    // Lists of what rules may cover name every subject but settle none of them.
    if (/^Power .*(make (rules|regulations)|amend)|^Bye-laws/.test(title)) score *= 0.45;
    if (b.s.law.id === 'osh' && !has(['plantat', 'beedi', 'film', 'audio', 'journalist', 'factori', 'dock', 'build', 'cigar'].map(stem))) {
      if (/audio-visual|plantation/i.test(title) || ['74', '75', '76', '77', '92', '93'].includes(n)) score *= 0.5;
    }
    if (title === 'Definitions') {
      // "What is an agent?" is settled by the definition whose quoted name is that word.
      const name = new Set(words(b.parts[0].text.match(/[“"]([^”"]+)[”"]/)?.[1] || ''));
      const exact = name.size && groups.filter((g) => name.has(g.own)).length === name.size && groups.filter((g) => !name.has(g.own)).every((g) => COMMON.has(g.own));
      score *= defines && exact ? 3 : 0.6;
    }
    if (chapter === 'SCHEDULES' && !has(['royalti', 'schedul', 'rat', 'rent', 'list', 'diseas', 'critic', 'strateg', 'captiv'].map(stem))) score *= 0.75;
    scored.push({ b, score, share, hits });
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const terms = [...new Set(groups.flatMap((g) => [...g.any.keys()]))];
  // Sure when most of the question is covered; a guess, and called one, when two or more of its ideas are.
  const ahead = scored.slice(0, 3), share = Math.max(0, ...ahead.map((r) => r.share));
  const sure = ahead.some((r) => r.share >= 0.58 && (r.hits >= 2 || r.share > 0.9)) || (top && pinned(top.b) && top.share > 0.4);
  const guess = ahead.some((r) => r.hits >= 2 && r.share >= LEAST);
  if (!sure && !guess) return { kind: 'none', terms, results: [], reason: 'words', missing: groups.filter((g) => !g.known).map((g) => g.word) };
  const results = [];
  for (const { b, score, share } of scored) {
    if (score < top.score * 0.45 || share < (sure ? 0.4 : LEAST * 0.8)) continue;
    const same = results.find((r) => r.s === b.s);
    if (same) { if (same.blocks.length < 2 && score > top.score * 0.7) same.blocks.push(b); continue; }
    if (results.length === limit) continue;
    results.push({ s: b.s, blocks: [b], score, share });
  }
  for (const r of results) {
    r.parts = r.blocks.flatMap((b) => b.parts).sort((a, b) => a.i - b.i);
    const rank = r.parts.map((p) => {
      const set = new Set(words(p.text));
      const pin = subjects.some((t) => t.at && t.id === r.s.id && p.where.endsWith(t.at));
      return { p, v: (pin ? 2 * total : 0) + groups.reduce((a, g) => a + g.weight * Math.max(0, ...[...g.any].map(([w, k]) => (set.has(w) ? k : 0))), 0) };
    }).sort((a, b) => b.v - a.v);
    r.best = rank.filter((x) => x.v && x.v >= rank[0].v * 0.75).slice(0, 3).map((x) => x.p.i);
    delete r.blocks;
  }
  return { kind: sure ? 'answer' : 'guess', terms, results };
}

// Facts about the two laws that their own text cannot say.
const DGMS = 'https://dgms.gov.in/writereaddata/UploadFile/DGMS_GLANCE_07012026.pdf';
export function notes(question, results) {
  const q = question.toLowerCase(), out = [];
  if (/mines act|\b1952\b/.test(q)) out.push({ text: 'The Mines Act, 1952 was repealed on 21 November 2025, when the OSH Code 2020 came into force. This tool searches the Code.', url: DGMS });
  if (/(coal mines regulation|metalliferous|\bcmr\b|\bmmr\b|regulations? (1961|2017)|mines rules|\b1955\b)/.test(q)) out.push({ text: 'The Coal Mines Regulations 2017, the Metalliferous Mines Regulations 1961 and the Mines Rules are separate from the two laws here, so their details are not in this tool.', url: DGMS });
  if (/\bdgms\b/.test(q)) out.push({ text: 'In the OSH Code the head of DGMS appears as the “Chief Inspector-cum-Facilitator” for mines.', url: DGMS });
  const shown = results[0]?.parts.filter((p) => !results[0].best.length || results[0].best.includes(p.i)).map((p) => p.text).join(' ') || '';
  if (/\b(prescribed|notified) by|as may be (prescribed|notified)|may prescribe/.test(shown)) out.push({ text: 'Part of this is left to government rules or notifications (“as may be prescribed”). Those are not in this tool.' });
  return out;
}
