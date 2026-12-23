#!/usr/bin/env python3
"""One-off generator: tajweed colours for our Quran text.

Source: cpfair/quran-tajweed (CC BY 4.0, commit 496f71c), annotations made by
its decision trees on the Tanzil.net Uthmani text (copy of April 2017). The
annotations are character offsets into THAT text; ours (ayahs.text_ar) is the
same Quran in another Uthmani encoding (pause signs, tatweel, other tanween
code points), so each verse is aligned character by character and every
annotation moved onto our text.

Safety rule: an annotation is kept only when every character it covers lines
up with ours and the covered signs are the same once the encodings' known
equivalences are applied. Otherwise it is dropped: a letter left uncoloured
rather than a wrong colour. Each row also stores the md5 of the verse text it
was computed on, and the API serves it only while ayahs.text_ar still has
that md5.

    curl -LO https://raw.githubusercontent.com/cpfair/quran-tajweed/496f71cd191da00fa2a37ded79dbbddb033bb0ad/output/tajweed.hafs.uthmani-pause-sajdah.json
    curl -L -o quran-uthmani.txt https://github.com/cpfair/quran-tajweed/files/7281388/quran-uthmani.txt
    psql "$DB_URL" -At -F $'\\t' -c "SELECT surah_number, number_in_surah, text_ar FROM ayahs ORDER BY 1, 2" > ayahs.tsv
    python3 backend/scripts/gen_tajweed.py tajweed.hafs.uthmani-pause-sajdah.json quran-uthmani.txt ayahs.tsv \\
        > backend/migrations/0025_ayah_tajweed.sql

Standard library only. Prints a summary on stderr.
"""
import difflib
import hashlib
import json
import sys
import unicodedata

# Same sign, different code point, in every context: swapped before aligning
# (one for one, so offsets don't move). Tanzil's sukun is our U+06E1; its
# "silent letter" sign U+06DF is our U+0652.
SWAP = str.maketrans({'ْ': 'ۡ', '۟': 'ْ'})
# Same sign in context (Tanzil, ours): alif maqsura written as ya, and the
# tanween forms the King Fahd encoding uses before certain letters.
SAME = {('ى', 'ي'), ('ً', 'ٗ'), ('ٍ', 'ٖ'), ('ٌ', 'ٞ'),
        ('ٌ', 'ُ'), ('ً', 'َ'), ('ٍ', 'ِ')}
# Marks without sound that our text adds: pause signs, tatweel (and spaces
# when an annotation spans two words).
SILENT = set('ۖۗۘۙۚۛۜ۞۩ـ ')
CLASS = {y: x for x, y in SAME}


def canon(t):
    return ''.join(CLASS.get(c, c) for c in t if c not in SILENT)


def letters(t):
    t = t.replace('ى', 'ي')
    return ''.join(c for c in t if not unicodedata.category(c).startswith('M') and c not in SILENT)


def mapping(r, o):
    """Index in Tanzil's verse -> index in ours, where characters line up one for one."""
    m = [None] * len(r)
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, r, o, autojunk=False).get_opcodes():
        if op == 'equal':
            for k in range(i2 - i1):
                m[i1 + k] = j1 + k
        elif op == 'replace':
            js = [j for j in range(j1, j2) if o[j] not in SILENT or o[j] in r[i1:i2]]
            if len(js) == i2 - i1 and all(r[i1 + k] == o[j] or (r[i1 + k], o[j]) in SAME for k, j in enumerate(js)):
                for k, j in enumerate(js):
                    m[i1 + k] = j
    return m


def main(annotations_path, tanzil_path, ours_path):
    tanzil = {}
    for line in open(tanzil_path, encoding='utf-8'):
        if line.startswith('#') or '|' not in line:
            continue
        s, a, t = line.rstrip('\n').split('|', 2)
        tanzil[(int(s), int(a))] = t
    ours = {}
    for line in open(ours_path, encoding='utf-8'):
        s, a, t = line.rstrip('\n').split('\t', 2)
        ours[(int(s), int(a))] = t
    basmala = tanzil[(1, 1)]

    kept = dropped = 0
    rows = []
    for verse in json.load(open(annotations_path, encoding='utf-8')):
        key = (verse['surah'], verse['ayah'])
        r, o = tanzil[key], ours[key]
        # Tanzil opens every surah but 1 and 9 with the basmala, in its first verse.
        shift = len(basmala) + 1 if key[1] == 1 and key[0] not in (1, 9) and r.startswith(basmala + ' ') else 0
        r = r[shift:].translate(SWAP)
        m = mapping(r, o)
        spans = []
        for a in verse['annotations']:
            s, e = a['start'] - shift, a['end'] - shift
            if s < 0:
                continue  # inside the basmala, which our verse doesn't repeat
            idx = [m[i] for i in range(s, e)]
            ok = all(x is not None for x in idx) and all(y > x for x, y in zip(idx, idx[1:]))
            ok = ok and all(c in SILENT for x, y in zip(idx, idx[1:]) for c in o[x + 1:y])
            ok = ok and canon(r[s:e]) == canon(o[idx[0]:idx[-1] + 1])
            ok = ok and letters(r[s:e]) == letters(o[idx[0]:idx[-1] + 1])
            if ok:
                spans.append([a['rule'], idx[0], idx[-1] + 1])
                kept += 1
            else:
                dropped += 1
        md5 = hashlib.md5(o.encode('utf-8')).hexdigest()
        rows.append((key[0], key[1], md5, json.dumps(spans, ensure_ascii=False, separators=(',', ':'))))

    out = sys.stdout
    out.write('-- Tajweed colours: which characters of each verse follow which rule.\n')
    out.write('-- Generated by backend/scripts/gen_tajweed.py from cpfair/quran-tajweed\n')
    out.write('-- (CC BY 4.0, https://github.com/cpfair/quran-tajweed, commit 496f71c),\n')
    out.write('-- itself made on the Tanzil.net Uthmani text (https://tanzil.net).\n')
    out.write(f'-- {kept} annotations kept, {dropped} dropped (they did not line up with our text).\n')
    out.write('-- spans: [[rule, start, end], ...], code point offsets into ayahs.text_ar.\n')
    out.write('-- text_md5: md5(text_ar) when generated; the API ignores a row whose verse changed.\n')
    out.write('CREATE TABLE IF NOT EXISTS ayah_tajweed (\n'
              '    surah_number INTEGER NOT NULL,\n'
              '    number_in_surah INTEGER NOT NULL,\n'
              '    text_md5 CHAR(32) NOT NULL,\n'
              '    spans JSONB NOT NULL,\n'
              '    PRIMARY KEY (surah_number, number_in_surah)\n'
              ');\n\n')
    for i in range(0, len(rows), 500):
        out.write('INSERT INTO ayah_tajweed (surah_number, number_in_surah, text_md5, spans) VALUES\n')
        out.write(',\n'.join(f"({s},{a},'{h}','{j}')" for s, a, h, j in rows[i:i + 500]))
        out.write('\nON CONFLICT (surah_number, number_in_surah) DO UPDATE SET text_md5 = EXCLUDED.text_md5, spans = EXCLUDED.spans;\n')
    print(f'{len(rows)} verses, {kept} annotations kept, {dropped} dropped', file=sys.stderr)


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
