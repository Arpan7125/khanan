"""Turns the two official PDFs into web/laws.json: every section with its heading, paragraphs and PDF page.

    python -I tools/extract.py mmdr.pdf osh.pdf

It stops with an error when a section is missing, out of order or empty. Needs PyMuPDF.
"""
import hashlib, json, re, sys
from collections import Counter
from pathlib import Path
import pymupdf

MMDR, OSH = map(Path, sys.argv[1:3])
KNOWN = {
    'mmdr': 'f298d4f4454b34eae62676d6b614fa197ecb33b553f1186dfbc9135e689fdb54',
    'osh': '9ce8f68b88f725fbce4fadfb45d9ddc3ed7a5f59d92a2ebd3d5bd7ebb1c83891',
}
for name, path in (('mmdr', MMDR), ('osh', OSH)):
    if hashlib.sha256(path.read_bytes()).hexdigest() != KNOWN[name]:
        sys.exit(f'{path} is not the edition this program was written for.')


def tidy(text):
    text = text.replace('\u00ad', '').replace('\u00a0', ' ').replace('\uf02d', '-')
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\(\s*([\w-]{1,5})\s*\)', r'(\1)', text)
    text = re.sub(r'\s+([,;.:)])', r'\1', text)
    text = re.sub(r'([a-z])— ?', r'\1— ', text)
    return text.strip()


def lines(page, keep):
    """The lines of a page from top to bottom, built from the pieces that `keep` accepts."""
    pieces = []
    for block in page.get_text('dict')['blocks']:
        for line in block.get('lines', []):
            spans = [s for s in line['spans'] if keep(s)]
            if spans:
                low = spans[0]['origin'][1]
                spans = [s for s in line['spans'] if s in spans or (7 < s['size'] < 8.5 and s['text'].strip().isdigit() and s['origin'][1] > low + .5)]
            if ''.join(s['text'] for s in spans).strip():
                pieces.append([spans[0]['bbox'][0], line['bbox'][1], spans, line['bbox'][3]])
    pieces.sort(key=lambda p: (round(p[1]), p[0]))
    out = []
    for x, y, spans, low in pieces:
        if out and abs(out[-1]['y'] - y) < 4:
            out[-1]['spans'] += spans
        else:
            out.append({'x': x, 'y': y, 'spans': list(spans), 'low': low})
    for line in out:
        line['spans'].sort(key=lambda s: s['bbox'][0])
        text = ''
        last = None
        for s in line['spans']:
            if last is not None and s['bbox'][0] - last > 1.5 and not text.endswith(' '):
                text += ' '
            text += s['text']
            last = s['bbox'][2]
        line['text'] = text
        line['bold'] = ''.join(s['text'] for s in line['spans'] if s['flags'] & 16).strip()
    return out


MARK = re.compile(r'^\(?(\d{1,3}(-?[A-Z]{1,2})?|[a-z]{1,4}|[a-z]{1,2}-[a-z]{1,2}|[ivxlc]+|[A-Z]{1,2})\)|^[ivx]+\. |^(Provided|Explanation|Notes?\b|Illustration)')


class Act:
    def __init__(self):
        self.sections, self.now = [], None

    def start(self, number, title, page, chapter, kind='section'):
        self.now = {'n': number, 'title': tidy(title), 'chapter': chapter, 'page': page, 'kind': kind, 'parts': []}
        self.sections.append(self.now)

    def add(self, text, page, fresh, depth=None):
        text = tidy(text)
        if not text or self.now is None:
            return
        parts = self.now['parts']
        if parts and fresh == 'page':  # the first line of a page goes on with the last one of the page before it
            fresh = bool(re.search(r'[.;:—-]$|[;,] ?(and|or)$', parts[-1][0]))
        refers = parts and re.search(r'(section|clause|paragraph|Part)s?$', parts[-1][0])  # "sub-section" + "(4) of ..."
        joined = parts and (refers or not (MARK.match(text) or fresh))
        if joined:
            glue = '' if parts[-1][0].endswith('-') and text[0].islower() else ' '
            parts[-1][0] = tidy(parts[-1][0] + glue + text)
        else:
            parts.append([text, page] + ([depth] if depth is not None else []))


def strip_marks(text):
    text = re.sub(r'\[\s*(omitted)\s*\]', '\x01\\1\x02', text, flags=re.I)  # a clause that is gone stays marked as gone
    text = re.sub(r'\](?=\w)', ' ', text).replace('[', '').replace(']', '')
    return text.replace('\x01', '[').replace('\x02', ']').replace('licence s,', 'licences,').replace('licence s ', 'licences ')


# Words that close a whole list but are printed straight after its last clause, and marks that share a line: (section, before, after).
SPLIT = [
    ('10B', 'for any reason whatsoever,', 'the Central Government may require'), ('10BA', 'for any reason whatsoever.', 'The Central Government may require'),
    ('11', 'for any reason whatsoever,', 'the Central Government may require'), ('11A', 'two or more companies,', 'to carry on coal or lignite'),
    ('11A', 'such mines;', 'such other conditions'), ('12', 'exploration licenses.', 'in each of which'),
    ('26', 'subordinate to a State Government;', 'as may be specified in the notification'),
    ('15B', 'other than minor mineral;', '(iii) regulation of such lease'),
]


def split_lists(sections):
    for number, before, after in SPLIT:
        parts = next(s for s in sections if s['n'] == number)['parts']
        for i, (text, page) in enumerate(parts):
            found = re.search(re.escape(before) + r'[\s`\\]*(?=' + re.escape(after) + ')', text)
            if found:
                parts[i:i + 1] = [[text[:found.start()] + before, page], [text[found.end():], page]]
                break
        else:
            sys.exit(f'{number}: "{before} {after}" is not there')


# ---------- Mines and Minerals (Development and Regulation) Act, 1957 ----------
def read_mmdr():
    act, chapter, heading, title, before = Act(), '', [], None, (0, '')
    doc = pymupdf.open(MMDR)
    clean = strip_marks  # the brackets only mark changes, which the notes explain
    # Notes are set in 9 points, and the small numbers that point to them in 8.
    keep = lambda s: s['size'] > 9.5 and s['bbox'][1] < 775
    for number in range(3, 51):
        last = None
        for line in lines(doc[number - 1], keep):
            text, bold = tidy(clean(line['text'])), tidy(clean(line['bold']))
            gap = 'page' if last is None else line['y'] - last > 20
            last = line['y']
            found = re.match(r'^(\d{1,2})\s*\.?\s*-?\s*([A-Z]{1,2})?\s*\.\s*(?=[A-Z])(.*)', text)
            whole = bold and len(bold) >= .55 * len(text)
            if found and (whole or (bold and int(found[1]) == before[0] + 1)):
                n = (int(found[1]), found[2] or '')
                if n > before:
                    before = n
                    if heading:
                        chapter, heading = ' '.join(heading), []
                        chapter = 'PRELIMINARY' if chapter.endswith('PRELIMINARY') else chapter  # drops the Act's own title
                    name, _, rest = found[3].partition('Repealed by')
                    act.start(f'{n[0]}{n[1]}', name.rstrip('—–- .'), number, chapter)
                    title = None if rest else act.now
                    act.add('Repealed by' + rest if rest else '', number, True)
                    continue
            if text and text.isupper() and whole and len(text) > 3:
                heading.append(text)
                title = None
                continue
            if title and whole and not gap and not text.startswith(('Explanation', '(')):
                title['title'] = tidy(title['title'] + ' ' + text)
                continue
            if before[0] and text:
                title = None
                act.add(text, number, gap)
    split_lists(act.sections)
    read_schedules(doc, act, lambda t: tidy(clean(t)))
    for s in act.sections:
        s['title'] = s['title'].rstrip('. ')
    return act.sections


def table_rows(doc, pages, words):
    """Rows of the royalty table as [page, number, [[grade, rate], ...]], each rate beside the grade it stands next to."""
    for number in pages:
        for table in doc[number - 1].find_tables().tables:
            for row in table.rows:
                cells = []
                for box in (c for c in row.cells if c):
                    r = pymupdf.Rect(box)
                    inside = lambda s: s['size'] > 9.5 and r.contains(pymupdf.Point((s['bbox'][0] + s['bbox'][2]) / 2, (s['bbox'][1] + s['bbox'][3]) / 2))
                    cells.append([(l['y'], l['text']) for l in lines(doc[number - 1], inside)])
                if len(cells) < 2:
                    continue
                name, rate = cells[1], cells[-1] if len(cells) > 2 else []
                starts = [y for i, (y, _) in enumerate(rate) if i == 0 or y - rate[i - 1][0] > 17]
                edges = starts[1:] + [9e9]
                pairs, low = [], -1
                for high in edges:
                    take = lambda column: words(' '.join(t for y, t in column if low <= y < high - 2))
                    pairs.append([take(name), take(rate)])
                    low = high - 2
                yield number, words(' '.join(t for _, t in cells[0])), pairs


def clean_words(text):
    return text.replace('[', ' ').replace(']', ' ')


# Rows whose grades and rates the table does not line up; the words are compared with the ones read from the page.
def by_product(name, metal):
    ore = f'{metal} metal contained in the ore produced.'
    price = f'per cent. of the average sale price of {metal} metal chargeable on the'
    return f'{name}: (i) Primary: Four {price} {ore} (ii) By-product: Two {price} by-product {ore}'


PAIRED = {
    '1': 'Apatite and Rock Phosphate: (i) Apatite: Five per cent of average sale price on ad valorem basis. (ii) Rock Phosphate: (a) Above 25 per cent P2O5: Twelve and half per cent of average sale price on ad valorem basis. (b) Up to 25 per cent P2O5: Six per cent of average sale price on advalorem basis.',
    '10A': by_product('Cobalt', 'Cobalt'), '41A': by_product('Selenium', 'Selenium'),
    '47A': by_product('Tantalum (produced from ores other than Columbite-tantalite)', 'Tantalum'),
    '48A': by_product('Titanium (produced from ores other than Brown Ilmenite (Leucoxene), Ilmenite and Rutile occurring in Beach Sand Minerals found in teri or beach sands)', 'Titanium'),
    '35-A': 'Platinum Group of Metals: (i) Platinum and Palladium: Four Per cent of London Bullion Market Association price chargeable on the Platinum and Palladium metals in ore produced; (ii) Rhodium, Iridium and Ruthenium: Four per cent of Johnsom Matthey Precious Metals Management price chargeable on the Rhodium, Iridium and Ruthenium metals in ore produced; (iii) Osmium: Four per cent of Osmium-Preis.com price chargeable on the Osmium metal in ore produced.',
}
ROYALTY = 'Equivalent to the royalty payable'
TYPED = {
    'Sixth Schedule': [
        ('(i) For non-auctioned captive mines (other than coal and lignite):', 64),
        ('1. Bauxite: (i) Metallurgical Grade: Equivalent to one hundred and fifty per cent. of the royalty payable; (ii) Non-Metallurgical Grade: ' + ROYALTY, 64),
        ('2. Chromite: (i) Up to forty per cent. of Cr2O3: ' + ROYALTY + '; (ii) forty per cent. and more of Cr2O3 and concentrates: Equivalent to two hundred per cent. of the royalty payable', 64),
        ('3. Iron ore: (i) Lumps, ROM and concentrates: Equivalent to two hundred and fifty per cent. of the royalty payable; (ii) Fines: Equivalent to one hundred and fifty per cent. of the royalty payable', 64),
        ('4. Limestone: (i) L.D. Grade (less than 1.5 per cent silica content): Equivalent to two hundred per cent. of the royalty payable; (ii) Other grades: ' + ROYALTY, 64),
        ('5. Manganese: (i) Less than thirty-five per cent of manganese content: ' + ROYALTY + '; (ii) Thirty-five per cent. and above of manganese content: Equivalent to five hundred per cent. of the royalty payable', 64),
        ('5A. Minerals specified in Part-D of the First Schedule: Nil', 64),
        ('6. Other minerals: ' + ROYALTY, 64),
        ('(ii) For auctioned captive mines (other than coal and lignite):', 64),
        ('1. Sale of mineral up to twenty-five per cent of annual production: Nil', 65),
        ('2. Sale of mineral more than twenty-five per cent and up to fifty per cent. of annual production: Equivalent to fifty per cent. of the royalty payable', 65),
        ('(iii) For coal and lignite:', 65),
        ('1. (i) Captive coal and lignite mines, auctioned for power sector through reverse bidding under the Coal Mines (Special Provisions) Act, 2015 (11 of 2015): Equivalent to two hundred per cent. of the royalty payable', 65),
        ('(ii) Captive coal and lignite mines allocated through allotment route [other than mines covered under item no. (iv)]: ' + ROYALTY, 65),
        ('(iii) Captive coal and lignite mines allocated through auction route [other than mines covered under item nos. (i) and (iv)]: ' + ROYALTY, 65),
        ('(iv) For captive coal and lignite mines that were auctioned and allotted with condition allowing sale of coal up to twenty-five per cent. of annual production: (a) for sale of coal up to twenty-five per cent of annual production: Additional amount payable as per the condition mentioned in the tender document or allotment document; (b) for sale of coal more than twenty-five per cent. and up to fifty per cent of annual production: Fifty per cent. of the royalty payable', 65),
    ],
    'Eighth Schedule': [
        (f'{lease} Additional amount in case the included mineral is a mineral specified in Part-D of the First Schedule or the Seventh Schedule: Nil. '
         f'Additional amount in case the included mineral is not a mineral specified in Part-D of the First Schedule or the Seventh Schedule: {other}', 67)
        for lease, other in (
            ('(i) Auctioned mining lease (including coal and lignite mining lease auctioned on revenue share basis for sale of coal).', 'Nil.'),
            ('(ii) Non-auctioned mining lease.', 'Equivalent to amount of royalty on the included mineral.'),
            ('(iii) Coal and lignite mining lease auctioned on per tonne basis or power tariff basis.', 'Equivalent to amount of royalty on the included mineral.'),
        )
    ],
}


def read_schedules(doc, act, words):
    keep = lambda s: s['size'] > 9.5 and s['bbox'][1] < 775
    text = lambda n: [(words(l['text']), l['x']) for l in lines(doc[n - 1], keep)]

    act.start('First Schedule', 'Specified minerals', 51, 'SCHEDULES', 'schedule')
    for n in (51, 52):
        for t, _ in text(n):
            if t.startswith('PART '):
                act.add(t + ':', n, True)
            elif re.match(r'^\d+\.', t):
                act.add(t, n, False)
            elif act.now['parts'] and not re.search(r'SCHEDULE|SPECIFIED|sections|10B', t):
                act.add(t, n, False)

    for part in act.now['parts']:  # Part C is printed in two columns
        head, *items = re.split(r' (?=\d+\. )', part[0])
        part[0] = ' '.join([head, *sorted(items, key=lambda t: int(t.split('.')[0]))])

    act.start('Second Schedule', 'Rates of royalty in respect of minerals', 53, 'SCHEDULES', 'schedule')
    rows = []
    for n, item, pairs in table_rows(doc, range(53, 61), words):
        if item.startswith('Serial'):
            continue
        if re.match(r'^\d', item):
            item = re.match(r'^[\d]+-?[A-Z]?', item)[0]  # "1. (i) (ii)" has its grades in the next column
            rows.append([item, pairs, n])
        elif item.startswith('(') or not item:
            for grade, rate in pairs:
                if grade and not rate:  # the rest of a name that began on the page before
                    rows[-1][1][-1][0] += ' ' + grade
                elif grade:
                    rows[-1][1].append([grade, rate])
                elif rate:
                    rows[-1][1][-1][1] = tidy(rows[-1][1][-1][1] + ' ' + rate)
    for item, pairs, n in rows:
        pairs = [[g.rstrip(': '), r] for g, r in pairs if g or r]
        if not pairs[0][1] and len(pairs) > 1:  # a mineral on its own line, its grades below it
            pairs[1][0] = f'{pairs[0][0]}: {pairs[1][0]}'
            pairs.pop(0)
        if any(not r for _, r in pairs) and item != '10':
            sys.exit(f'Royalty item {item} has no rate: {pairs}')
        line = '; '.join(f'{g}: {r}' if g else r for g, r in pairs)
        if item in PAIRED:
            bag = lambda t: Counter(w for w in re.findall(r'\w+', t.lower()) if w not in ('i', 'ii', 'iii'))
            if bag(line) != bag(PAIRED[item]):
                sys.exit(f'Royalty item {item}: {bag(line) - bag(PAIRED[item])} {bag(PAIRED[item]) - bag(line)}')
            line = PAIRED.pop(item)
        act.now['parts'].append([f'{item}. {line}' + ('' if pairs[0][1] else ' [no rate in the table, see note 1 below]'), n])
    if PAIRED:
        sys.exit(f'Royalty items not found: {list(PAIRED)}')
    after = False
    for t, _ in text(60):
        after = after or t.startswith('Notes')
        if after:
            act.add(t, 60, bool(re.match(r'^\d+\.', t)))

    for name, title, pages in (
        ('Third Schedule', 'Rates of dead rent', [61]),
        ('Fourth Schedule', 'Notified minerals', [62]),
        ('Fifth Schedule', 'Additional amount on grant or extension of mining lease', [63]),
        ('Sixth Schedule', 'Additional amount for sale of minerals from captive mines', [64, 65]),
        ('Seventh Schedule', 'Minerals for which an exploration licence is granted', [66]),
        ('Eighth Schedule', 'Additional amount for other minerals included in a mining lease', [67]),
    ):
        act.start(name, title, pages[0], 'SCHEDULES', 'schedule')
        typed = TYPED.get(name)
        if typed:  # tables without lines around the cells, typed by hand and checked against the page
            act.now['parts'] = [list(p) for p in typed]
            for t, n in typed:
                page = Counter(re.findall(r'\w+', ' '.join(clean_words(l['text']) for l in lines(doc[n - 1], keep)).lower()))
                left = Counter(re.findall(r'\w+', t.lower())) - page
                if left:
                    sys.exit(f'{name}: not on page {n}: {left}')
        for n in pages:
            boxes = [pymupdf.Rect(t.bbox) for t in doc[n - 1].find_tables().tables] if not typed else []
            done = set()
            for l in lines(doc[n - 1], keep):
                box = next((i for i, b in enumerate(boxes) if b.y0 - 2 <= l['y'] <= b.y1 - 4), None)
                if box is not None:
                    if box not in done:
                        done.add(box)
                        rows = [[words(c) for c in r] for r in [
                            [' '.join(x['text'].strip() for x in lines(doc[n - 1], lambda s, r=pymupdf.Rect(c): s['size'] > 8.5 and r.contains(pymupdf.Point((s['bbox'][0] + s['bbox'][2]) / 2, (s['bbox'][1] + s['bbox'][3]) / 2)))) if c else '' for c in row.cells]
                            for row in doc[n - 1].find_tables().tables[box].rows]]
                        for r in rows:
                            act.now['parts'].append([' | '.join(c for c in r if c), n, 'row'])
                    continue
                t = words(l['text'])
                if typed and not any(p[0].startswith('Explanation') for p in act.now['parts']) and not t.startswith('Explanation'):
                    continue
                if re.search(r'THE \w+ SCHEDULE|^\(?\s*See |^RATES OF|^MINERALS$|^-+$|AND 10BA', t) and len(t) < 70:
                    continue
                act.add(t, n, bool(re.match(r'^(\d+\.|\(\w{1,4}\)|Explanation)', t)))
        act.now['parts'] = [p[:2] for p in act.now['parts'] if p[0]]


def headline(pieces):
    text = re.sub(r'\d+ of \d{4}\.', '', ' '.join(pieces))  # the margin also holds the numbers of other Acts
    text = re.sub(r'\s*-\s*(cum)\s*-\s*', r'-\1-', text)
    text = re.sub(r'\b(non|self|bye|inter)- ', r'\1-', text, flags=re.I)
    text = re.sub(r'- (?=[a-z])', '', text)
    return re.split(r'(?<=do so\.) ', tidy(text))[0]


# ---------- Occupational Safety, Health and Working Conditions Code, 2020 ----------
def read_osh():
    act, chapter, before, started, waiting = Act(), '', 0, False, False
    doc = pymupdf.open(OSH)
    for number in range(1, len(doc) + 1):
        page = doc[number - 1]
        # The headings stand in the margin: on the right of odd pages and on the left of even ones.
        margin = lambda s: s['size'] < 9 and (s['bbox'][0] > 478 or s['bbox'][2] < 117) and s['bbox'][1] > 85
        notes = lines(page, margin)
        last = None
        for line in lines(page, lambda s: not margin(s) and s['bbox'][1] > (85 if number > 1 else 640) and 110 < s['bbox'][0] < 480 and not s['font'].startswith(('Vivek', 'Myriad'))):
            text = tidy(line['text'])
            gap = 'page' if last is None else line['y'] - last > 15
            last = line['y']
            if re.match(r'^CHAPTER [IVX]+$', text):
                chapter, waiting = text, True
                continue
            if re.match(r'^PART [IVX]+$', text):
                chapter, waiting = f"{chapter.split(', Part')[0]}, {text.replace('PART', 'Part')}", 'part'
                continue
            if waiting:
                if text.isupper():
                    fresh = waiting is True or waiting == 'part'
                    chapter = f'{chapter}: {text}' if fresh else f'{chapter} {text}'
                    waiting = 'more'
                    continue
                waiting = False
            schedule = re.match(r'^THE (FIRST|SECOND|THIRD) SCHEDULE$', text)
            if schedule:
                title = {'FIRST': 'Industries involving hazardous processes', 'SECOND': 'Matters for standards on safety and health', 'THIRD': 'Notifiable diseases'}[schedule[1]]
                act.start(f'{schedule[1].title()} Schedule', title, number, 'SCHEDULES', 'schedule')
                continue
            if act.now and act.now['kind'] == 'schedule':
                if not re.match(r'^(\[See|List of|—+$|-+$|Secretary to|DR\. |AND PUBLISHED|PUBLISHED BY|PRINTED BY|UPLOADED BY)', text):
                    act.add(text, number, bool(re.match(r'^(\d+\.|\()', text)))
                continue
            found = re.match(r'^(\d{1,3})\s*\.\s*(.*)', text)
            if found and re.match(r'^\d', line['bold']) and int(found[1]) == before + 1:
                before += 1
                near = [m for m in notes if m['y'] >= line['y'] - 8]
                heading, low = [], None
                for m in near:
                    if not heading and m['y'] > line['y'] + 14:
                        break
                    if low is not None and m['y'] - low > 12.5:
                        break
                    heading.append(m['text'].strip())
                    low = m['y']
                act.start(str(before), headline(heading), number, chapter)
                act.add(found[2], number, True, 0)
                continue
            if before:
                act.add(text, number, gap, max(0, round((line['x'] - 142) / 24)))
    for s in act.sections:
        s['title'] = s['title'].rstrip('. ')
    return act.sections


laws = [
    {'id': 'mmdr', 'short': 'MMDR Act 1957', 'name': 'Mines and Minerals (Development and Regulation) Act, 1957',
     'edition': 'As amended up to 20 November 2025, published by the Indian Bureau of Mines', 'about': 'Who may mine, licences, leases, royalty, auctions and illegal mining.',
     'pdf': 'https://ibm.gov.in/writereaddata/files/177132272469943d64d720dMMDR_Act_1957_as_amended_upto_20.11.2025.pdf', 'sections': read_mmdr()},
    {'id': 'osh', 'short': 'OSH Code 2020', 'name': 'Occupational Safety, Health and Working Conditions Code, 2020',
     'edition': 'As published in the Gazette of India on 29 September 2020, in force since 21 November 2025', 'about': 'Safety, health, working hours, leave, accidents and the special duties in mines.',
     'pdf': 'https://www.labour.gov.in/static/uploads/2025/07/e0971b414d2951d58dd958ecec9c8c09.pdf', 'sections': read_osh()},
]

wrong = []
for law in laws:
    seen = [s['n'] for s in law['sections'] if s['kind'] == 'section']
    numbers = sorted({int(re.match(r'\d+', n)[0]) for n in seen})
    expected = 33 if law['id'] == 'mmdr' else 143
    if numbers != list(range(1, expected + 1)):
        wrong.append(f"{law['id']}: sections missing: {sorted(set(range(1, expected + 1)) - set(numbers))}")
    for s in law['sections']:
        if not s['title'] or not s['parts']:
            wrong.append(f"{law['id']} {s['n']}: no {'heading' if not s['title'] else 'text'}")
if wrong:
    sys.exit('\n'.join(wrong))
out = Path(__file__).resolve().parent.parent / 'web' / 'laws.json'
out.write_text(json.dumps({'laws': laws}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(out, out.stat().st_size // 1024, 'KB', *(f"{law['short']}: {len(law['sections'])}" for law in laws))
