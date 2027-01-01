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
  [/(complain|report|whistle).*(name|identity|secret|anonym)|(name|identity|secret|anonym).*(complain)/, 'osh-39(3)'],
  [/explosive.*(rule|regulat|stor|handl|use)|(rule|regulat).*explosive/, 'osh-136(i)'],
  [/check[- ]?posts?|weigh[- ]?bridge/, 'mmdr-23c(2)(a)'],
  [/(who|what).*(count|includ|mean|is|are).*\bfamily\b.*(worker)?\W*$/, 'osh-2(1)(x)'],
  [/fenc(e|ing).*(abandon|pit|quarr|shaft|mine)/, 'osh-136(za)'],
  [/refus.*(go down|work|enter|unsafe|danger|roof)|(roof|unsafe|danger).*(refuse|stop work)/, 'osh-14(2)'],
  [/(clean|sweep|sanitation|security guard|canteen|gardening).*(contract)|contract.*(clean|sweep|sanitation|security guard)/, 'osh-57 osh-2(1)(p)'],
  [/(allowance|bonus|overtime|what).*(part of|count|includ|mean).*\bwages?\b/, 'osh-2(1)(zzj)'],
  [/(open ?cast|quarry).*(is|are|count|treated|called).*\bmines?\b|\bis an? (open ?cast|quarry)/, 'osh-2(1)(zl)(iv)'],
  [/(how many|days).*(work|before).*(paid|annual|earned) leave/, 'osh-32(1)(i)'],
  [/wages?.*(shut|clos|stop|prohibit).*|(shut|clos|stop|prohibit).*wages?/, 'osh-38(1)(B)(e)'],
  [/owner.*(own|himself|also|same).*manager|(own|also).*manager/, 'osh-67(1),_proviso'],
  [/\b(truck|vehicle|tractor|dumper|lorry|lorries).*(illegal|stolen|sand|seiz|caught|without)|(seiz|confiscat).*(truck|vehicle|tractor|tool)/, 'mmdr-21(4)'],
  [/(family|heirs?|victim).*\bfine\b|\bfine\b.*(family|heirs?|victim)/, 'osh-103(1),_proviso'],
  [/(old|existing|before 2015).*(lease|holder).*(district|foundation|dmf)/, 'mmdr-9b(6)'],
  [/safety officer/, 'osh-22(2)'],
  [/(fine|penalt|punish|jail|prison).*(mining|dig|extract|quarry).{0,20}(without|illegal)|(without|illegal).*(mining|dig|extract|quarry).*(fine|penalt|punish|jail|prison)/, 'mmdr-21(1)'],
  [/^\W*what (is|counts as|does|do you mean by) (a |an |the )?(word )?["“]?mines?["”]?( mean)?\W*$/, 'osh-2(1)(zl)'],
  [/hours?.*(week|weekly)|(week|weekly).*hours?/, 'osh-25(1)(b) osh-26'],
  [/(hours?|long).*(underground|below ?ground)|(underground|below ?ground).*(hours?|long)/, 'osh-25(1),_proviso_(i)'],
  [/(time limit|how (soon|long|quick)|when|within|deadline).*(report|notice|notif|inform|tell).*(death|died|fatal|accident)/, 'osh-10(1)'],
  [/\b1[4-7][- ]?(years?|yrs?)?[- ]?old|(minimum|lowest) age|(sixteen|seventeen|fifteen|fourteen)[- ]years?/, 'osh-70(1) osh-70(2)'],
  [/^(?!.*(check|weigh)).*((illegal|unlawful|without (a |any )?(licen[cs]e|lease|permission|permit)).*(min(e|es|ing|erals?)|sand|transport|quarry)|(sand|mineral|mining) (mafia|theft)|steal.*(sand|mineral|coal|ore))/, 'mmdr-21(1)'],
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
  [/^(?!.*(coal|lignite|lapse|start|idle|unused|dead rent|explor|prospect|renew)).*((how long|how many years|duration|term|period) .{0,25}lease|lease.{0,15}(last|duration|period|valid))/, 'mmdr-8a(2)'],
  [/^(?=.*(coal|lignite))(?=.*lease)(?=.*(how long|period|duration|years|last|term|valid))/, 'mmdr-8(2)'],
  [/^(?=.*(coal|lignite))(?=.*lease).*renew/, 'mmdr-8(3)'],
  [/lapse|(lease|mining|production).*(not|never|n.t|without) (start|begin|commenc|us)|unused lease|(stop|discontinu).*(mining|production).*years?/, 'mmdr-4a'],
  [/^(?=.*(lease|mine|mining|hold|company)).*(max|largest|biggest|how (much|big|large)|size|limit).*(area|land|hectare|km)|area limit|(max|largest|biggest).*lease/, 'mmdr-6(1)(b)'],
  [/(who|foreign|eligib|indian national|citizen|qualif).*(get|hold|apply|own|have|eligib|grant).*(lease|concession|licen)|foreign(er|ers)?.*(lease|mine|licen)/, 'mmdr-5'],
  [/district mineral|\bdmf\b|(people|village|communit|tribal|local).*affected/, 'mmdr-9b'],
  [/exploration (and development )?trust|\bnme(d)?t\b/, 'mmdr-9c'],
  [/dead rent/, 'mmdr-9a'],
  [/\b(transfer|sell|sale of)( of)?( (my|his|her|our|their|a|the|an|this))?( mining| composite| exploration)? (lease|licen[cs]e|concession)|(lease|licen[cs]e|concession)( be)? (transfer|sold)/, 'mmdr-12a(2)'],
  [/\b(how|where|procedure|process)\b.{0,15}\b(apply|application)\b.*(lease|concession)/, 'mmdr-10(1)'],
  [/minor mineral.*(rule|who|state|lease|royalt)|(rule|state|lease|royalt).*minor mineral|(rule|who|state).*sand/, 'mmdr-15'],
  [/(revision|appeal|challenge|review).*(state|lease|concession)|(lease|concession).*(revision|appeal|challenge|review)/, 'mmdr-30(a)'],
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

const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];
const plainMark = (mark) => mark.replace('-', '').toLowerCase();

// Does `mark` come after the open mark in the same list? Inserted clauses go (h), (ha), (hb), (i) and (z), (za), (zz), (zza).
function follows(open, mark) {
  if (open.aside || open.kind === 'number') return false;
  if (/^[A-Z]/.test(mark) !== (open.kind === 'capital')) return false;
  const a = plainMark(open.mark), b = plainMark(mark);
  if (open.kind === 'roman') return ROMAN.indexOf(b) > ROMAN.indexOf(a) && ROMAN.indexOf(b) <= ROMAN.indexOf(a) + 2;
  return b > a && b.charCodeAt(0) - a.charCodeAt(0) <= 1 && !(ROMAN.includes(b) && b.length > 1);
}

function marksOf(text) {
  const marks = [];
  let rest = text;
  for (let m; (m = rest.match(/^\(((?:\d{1,3}|[a-z]{1,4}|[A-Z]{1,2})(?:-?[A-Z]{1,2}|-[a-z]{1,2})?)\)\s*/) || rest.match(/^([ivx]+)\. /)); rest = rest.slice(m[0].length)) marks.push(m[1]);
  return marks;
}

function label(section, stack) {
  let text = '', aside = false;
  for (const s of stack) {
    if (s.aside) { text += `, ${s.aside}`; aside = true; } else { text += `${aside ? ' ' : ''}(${s.mark})`; aside = false; }
  }
  return `section ${section.n}${text}`;
}

// Gives every paragraph its exact place, such as "25(1)(a)", and groups them by sub-section.
// The labour code's paragraphs carry their indent (depth), which shows what a proviso or a closing line belongs to.
// The mining Act's indents are not reliable, so there a proviso goes with a clause only when the list goes on after it.
export function places(section) {
  if (section.kind === 'schedule') return schedulePlaces(section);
  const out = [], parts = section.parts;
  const definitions = section.title === 'Definitions';
  let stack = [], block = -1, clauseProviso = false;
  const asides = new Map();
  // The marks that come after paragraph i in the same sub-section.
  const later = (i) => {
    const next = [];
    if (definitions && /[—–:-]$/.test(parts[i][0])) return next;  // the marks that follow are its own list
    for (const [t, , d] of parts.slice(i + 1)) {
      const m = marksOf(t);
      if (/^\d/.test(m[0] || '') || (definitions && d === 1)) break;
      next.push(...m);
    }
    return next;
  };
  const clause = (s) => !s.aside && s.kind !== 'number';
  const upTo = (test) => stack.slice(0, stack.findLastIndex(test) + 1);
  for (const [i, [text, page, depth]] of parts.entries()) {
    const marks = marksOf(text);
    let fresh = i === 0;
    // In the list of definitions everything up to the next name belongs to the name above it, whatever its indent.
    const term = definitions && depth !== undefined && stack.length > 1 ? stack.slice(0, 2) : null;
    if (term && depth === 1 && marks.length && !/^\d/.test(marks[0])) {
      stack = [stack[0], { kind: 'letter', mark: marks[0], depth }];
      block++;
      out.push({ i, text, page, block, where: label(section, stack) });
      continue;
    }
    const aside = /^Provided/.test(text) ? 'proviso' : /^Explanation/.test(text) ? 'Explanation' : '';
    if (aside) {
      if (/^Explanation \d/.test(text) && stack.some((s) => s.aside)) stack = stack.slice(0, stack.findIndex((s) => s.aside));
      else if (/purposes? of this section|^Explanation.*\b(in|of) this section/i.test(text)) stack = [];
      else if (/purposes? of this sub-section/.test(text)) stack = stack.filter((s) => s.kind === 'number');
      else if (term && depth === 2 && !later(i).some((m) => stack.slice(2).some((s) => clause(s) && follows(s, m)))) stack = [];  // the whole definition
      else if (depth !== undefined) stack = stack.filter((s) => s.depth <= depth && !(s.aside && s.depth >= depth));
      else {
        const next = later(i);
        const held = stack.findIndex((s) => s.aside);
        const open = held < 0 ? stack : stack.slice(0, held);
        const last = open.findLastIndex((s) => clause(s) && (next.some((m) => follows(s, m)) || /purposes? of this clause/.test(text)));
        // Where earlier clauses have provisos of their own, the last one has too.
        if (last >= 0) clauseProviso = true;
        stack = last >= 0 ? open.slice(0, last + 1) : clauseProviso && aside === 'proviso' ? open.slice(0, open.findIndex(clause) + 1) : open.filter((s) => s.kind === 'number');
      }
      if (aside) stack = [...stack, { aside, depth, opens: /[—–:-]$/.test(text), number: text.match(/^Explanation ([IVX]+|\d)\b/)?.[1] }];
    } else if (!marks.length && i) {
      const held = stack.findLastIndex((s) => s.aside);
      const next = marksOf(parts[i + 1]?.[0] || '')[0];
      const open = depth !== undefined && next ? stack.findIndex((s) => clause(s) && follows(s, next)) : -1;
      // Closing words stand at the margin, but belong to the clause whose list they close.
      if (term && held >= 0 && stack[held].opens) stack = stack.slice(0, held + 1);
      else if (!term && open >= 0 && stack.length > open + 1) stack = stack.slice(0, open + 1);
      else stack = depth !== undefined ? stack.filter((s) => s.depth <= depth) : held >= 0 ? stack.slice(0, held + 1) : upTo((s) => s.kind === 'number');
    }
    if (marks.length && depth !== undefined) {  // a clause no deeper than a proviso or explanation has left it
      const over = stack.findIndex((s) => s.aside && s.depth >= depth);
      const inside = over >= 0 && ((['a', 'i'].includes(marks[0]) && stack.at(-1).opens) || stack.slice(over + 1).some((s) => s.depth === depth && follows(s, marks[0])));
      if (over >= 0 && !inside) stack = stack.slice(0, over);
    }
    if (term && !/^\d/.test(marks[0] || '')) stack = [...term, ...stack.filter((s) => !term.includes(s) && s.kind !== 'number')];
    for (const [k, mark] of marks.entries()) {
      const own = depth === undefined ? undefined : depth + k;
      if (/^\d/.test(mark)) { stack = [{ kind: 'number', mark, depth: own }]; fresh = true; clauseProviso = false; continue; }
      const before = i && !k ? parts[i - 1][0] : text.slice(0, text.indexOf(`(${mark})`));
      const begins = mark === 'i' && /([—–:-]|namely)\s*$/.test(before);  // a list starts after a dash or a colon
      const at = begins ? -1 : stack.findLastIndex((s) => follows(s, mark));
      const roman = ROMAN.includes(mark);
      if (at >= 0) stack = [...stack.slice(0, at), { ...stack[at], mark, depth: own }];
      else {
        const kind = roman ? 'roman' : /^[A-Z]/.test(mark) ? 'capital' : 'letter';
        // A list that starts anywhere but at its beginning carries on the one before it, as "(a), (b), iii." does.
        const last = stack.at(-1);
        if (!['a', 'i', 'A'].includes(mark) && last && !last.aside && last.kind !== 'number') stack = stack.slice(0, -1);
        stack = [...stack, { kind, mark, depth: own }];
      }
      if (definitions && stack.length === 1) fresh = true;
    }
    if (aside) {  // tells a second proviso from the first
      const me = stack.at(-1), at = label(section, stack.slice(0, -1)) + aside;
      asides.set(at, (asides.get(at) || 0) + 1);
      const n = asides.get(at);
      me.aside = me.number ? `Explanation ${me.number}` : n > 1 && aside === 'proviso' ? `${['second', 'third', 'fourth', 'fifth'][n - 2]} proviso` : aside;
    }
    if (fresh) block++;
    out.push({ i, text, page, block, where: label(section, stack) });
  }
  return out;
}

function schedulePlaces(section) {
  const numbered = section.parts.some(([t]) => /^(PART [A-Z]|\d+(-?[A-Z])?)\./.test(t));
  let table = '', item = '', aside = '', inner = '', block = -1;
  return section.parts.map(([text, page], i) => {
    const number = text.match(/^(\d+(?:-?[A-Z])?)\. /)?.[1], part = text.match(/^PART ([A-Z])\./)?.[1], clause = text.match(/^\((\w{1,4})\) /)?.[1];
    let fresh = i === 0 || !numbered;
    if (/^(Notes?|Explanation)\b/.test(text)) { aside = text.startsWith('Note') ? 'note' : 'Explanation'; table = item = inner = ''; fresh = true; }
    else if (part) { item = `Part ${part}`; fresh = true; }
    else if (/^\(i+\) For .*:$/.test(text)) { table = `table (${clause})`; item = inner = ''; fresh = true; }
    else if (number) { item = aside ? number : `item ${number}`; inner = ''; fresh = true; }
    else if (clause) inner = /^[a-h]$/.test(clause) && /^\([ivx]+\)/.test(inner) ? `${inner.match(/^\([ivx]+\)/)[0]}(${clause})` : `(${clause})`;
    if (fresh) block++;
    const where = [section.n, table, aside ? [aside, item + (item ? inner : '')].filter(Boolean).join(' ') + (item ? '' : inner && ` ${inner}`) : item ? item + inner : inner].filter(Boolean).join(', ');
    return { i, text, page, block, where };
  });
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

// The letter of "section 23A" must touch the number, or be a capital alone, so that "section 25 of" is section 25.
const NUMBERED = /(?<![’'\w])(?:[Ss](?:ection|ec|ECTION|EC)s?\.?|[Ss]\.)\s*(\d{1,3}(?:-?[A-Za-z]{1,2}(?![A-Za-z])| [A-D]\b(?! [a-z]))?)(?![\d])\s*(?:\((\d{1,2}[A-Za-z]?)\))?/;
const ORDINAL = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth)\s+schedule\b/i;
const LEAST = 0.36;
// Subjects that other laws settle. Their words also occur here, so without this list they would bring up a wrong section.
const OUTSIDE = /\b(income tax|gst|tds|customs duty|provident fund|epf|esic?|gratuity|bonus|minimum wages?|maternity|divorce|marriage|passport|visa|aadhaar card|pan card|driving licen[cs]e|traffic (fine|challan|police|rules?|signal)|bail|trademark|patent|copyright|cricket|bitcoin|crypto|stock market|share price|employees?'? compensation|workmen'?s compensation|industrial disputes?|(register|form|join|start) a (trade )?union|trade union regist\w*|strikes?|jobs? in|job vacanc\w+|recruitment|vacanc(y|ies)|land acquisition|acquired land|land (is|was|gets?) (acquired|taken)|per acre|which state (produce|has|is)\w*|(largest|biggest|top) producer|forest clearance|forest (conservation )?act|environmental? (clearance|impact)|msha|osha|(in|under) (the )?(usa?|u\.s\.a?\.?|united states|america|australia|canada|china|south africa|nepal|pakistan|bangladesh|uk|england)(?=\W*$| (law|mines?)))\b/i;
const COMMON = new Set(['mine', 'min', 'miner', 'mineral', 'government', 'central', 'stat', 'work', 'employ', 'work', 'establish'].map(stem));

export function search(index, question, limit = 5) {
  const asked = question.slice(0, 400);
  const which = /\bmmdr\b|minerals \(development/i.test(asked) ? 'mmdr' : /\bosh\b|occupational safety,? health/i.test(asked) ? 'osh' : '';
  const number = asked.match(NUMBERED)?.[1].replace(/[\s-]/g, '').toUpperCase();
  const schedule = asked.match(ORDINAL)?.[1].toLowerCase();
  if (number || schedule) {
    const found = index.sections.filter((s) => (!which || s.law.id === which)
      && (number ? s.section.n === number : s.section.n.toLowerCase().startsWith(schedule)));
    if (found.length) return { kind: 'section', terms: [], results: found.map((s) => {
      const sub = number && asked.match(NUMBERED)[2];
      return { s, parts: s.parts, best: sub ? s.parts.filter((p) => p.where === `section ${s.section.n}(${sub})`).slice(0, 1).map((p) => p.i) : [], score: 1 };
    }) };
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
  const subjects = TOPICS.filter(([test]) => test.test(asked.toLowerCase())).flatMap(([, ids]) => ids.split(' ')).map((t) => ({ id: t.replace(/\(.*/, ''), at: (t.match(/\(.*/)?.[0] || '').replaceAll('_', ' ') }));
  const place = (t) => `section ${t.id.replace(/^\w+-/, '').toUpperCase()}${t.at}`;
  const pinned = (b) => subjects.some((t) => t.id === b.s.id && (!t.at || b.parts.some((p) => p.where === place(t))));
  const exactly = (id, parts) => subjects.some((t) => t.at && t.id === id && parts.some((p) => p.where === place(t)));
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
    const exact = exactly(b.s.id, b.parts);
    if (!score && !exact) continue;
    const share = exact ? Math.max(0.6, covered / total) : covered / total;
    score *= (0.35 + share) * (1 + 0.5 * titled / total);
    if (pinned(b)) score = score * 1.6 + total * (exact ? 2 : 0.5) + (exact ? 20 : 0);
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
      const pin = subjects.some((t) => t.at && t.id === r.s.id && p.where === place(t));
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
  const shown = results[0]?.parts.map((p) => p.text).join(' ') || '';  // the whole sub-section: a limit may sit in its proviso
  if (/\b(prescribed|notified) by|as may be (prescribed|notified)|may prescribe/.test(shown)) out.push({ text: 'Part of this is left to government rules or notifications (“as may be prescribed” or “notified”). Those are not in this tool.' });
  if (/hours?/.test(q) && /week/.test(q) && results[0]?.s.id === 'osh-25') out.push({ text: 'The Code sets eight hours a day. It names no weekly number for mines; it leaves the other limits to notifications.' });
  if (results[0]?.s.law.id === 'osh' && results[0].s.id !== 'osh-68' && /sand|gravel|clay|kankar|laterite|boulder|building stone|slate|quarr|small mine/.test(q)) out.push({ text: 'Section 68 takes some small open-cast mines for sand, gravel, clay, building stone and similar minerals out of most of the Code.' });
  return out;
}
