"""Check in-app word spellings and readings against official JMdict entries."""
import argparse
import gzip
import json
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def kana_key(value):
    return ''.join(chr(ord(char) - 0x60) if '\u30a1' <= char <= '\u30f6' else char for char in value)


def visible_term(word):
    return word.get('display_text') or word.get('kanji') or word.get('reading')


def entry_forms(entry):
    kanji = [item.findtext('keb', '') for item in entry.findall('k_ele')]
    kana = []
    for item in entry.findall('r_ele'):
        kana.append({
            'text': item.findtext('reb', ''),
            'restrictions': [restriction.text or '' for restriction in item.findall('re_restr')],
            'kana_only': item.find('re_nokanji') is not None,
        })
    return kanji, kana


def readings_for_term(forms, term):
    kanji, kana = forms
    if term in kanji:
        return [
            kana_key(item['text']) for item in kana
            if not item['kana_only'] and (not item['restrictions'] or term in item['restrictions'])
        ]
    return [kana_key(item['text']) for item in kana if kana_key(item['text']) == kana_key(term)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--jmdict', required=True, help='path to JMdict_e.xml or JMdict_e.gz')
    args = parser.parse_args()
    jmdict_path = Path(args.jmdict)
    if not jmdict_path.is_file():
        parser.error('JMdict file not found')

    seeds = json.loads((ROOT / 'src/data/mock_life_words.json').read_text(encoding='utf-8'))
    candidates = json.loads((ROOT / 'data/life_words.candidates.json').read_text(encoding='utf-8'))
    seed_terms = {visible_term(word) for word in seeds}
    candidate_ids = {word['id'] for word in candidates}
    by_id = {}
    by_seed_term = {term: [] for term in seed_terms}

    opener = gzip.open if jmdict_path.suffix == '.gz' else open
    with opener(jmdict_path, 'rb') as source:
        for _, entry in ET.iterparse(source, events=('end',)):
            if entry.tag != 'entry':
                continue
            entry_id = int(entry.findtext('ent_seq', '0'))
            forms = entry_forms(entry)
            if entry_id in candidate_ids:
                by_id[entry_id] = forms
            kanji, kana = forms
            for term in seed_terms:
                if term in kanji or any(kana_key(item['text']) == kana_key(term) for item in kana):
                    by_seed_term[term].append(forms)
            entry.clear()

    seed_results = []
    for word in seeds:
        term = visible_term(word)
        readings = sorted({
            reading
            for forms in by_seed_term.get(term, [])
            for reading in readings_for_term(forms, term)
        })
        expected = kana_key(word['reading'])
        seed_results.append({
            'id': word['id'], 'term': term, 'reading': word['reading'],
            'jmdict_readings': readings,
            'status': 'verified' if expected in readings else ('mismatch' if readings else 'unresolved'),
        })

    candidate_results = []
    for word in candidates:
        term = visible_term(word)
        forms = by_id.get(word['id'])
        readings = readings_for_term(forms, term) if forms else []
        expected = kana_key(word['reading'])
        candidate_results.append({
            'id': word['id'], 'term': term, 'reading': word['reading'],
            'jmdict_readings': sorted(set(readings)),
            'status': 'verified' if expected in readings else ('mismatch' if readings else 'unresolved'),
        })

    results = {'seed': seed_results, 'candidates': candidate_results}
    for label, rows in results.items():
        print(f'{label}: {dict(Counter(row["status"] for row in rows))}')
        for row in rows:
            if row['status'] != 'verified':
                print(json.dumps(row, ensure_ascii=True))
    mismatches = sum(row['status'] == 'mismatch' for rows in results.values() for row in rows)
    if mismatches:
        raise SystemExit(f'{mismatches} reading mismatch(es); review the entries above')


if __name__ == '__main__':
    main()
