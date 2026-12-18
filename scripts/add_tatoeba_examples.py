"""Attach attributed Tatoeba sentence suggestions to unreviewed word candidates.

Requires the weekly per-language exports listed in scripts/README.md. Matches
are substring suggestions only; a human must check sense, register, translation,
reading and suitability before any candidate is used in the application.
"""
import argparse
import bz2
import json
import re
from pathlib import Path

ANNOTATION = re.compile(r'\[([^\[\]]+?)\|([^\[\]]+?)\]')


def lines(path):
    with bz2.open(path, 'rt', encoding='utf-8') as stream:
        for line in stream:
            yield line.rstrip('\n').split('\t')


def read_sentence_map(path):
    return {row[0]: (row[2], row[3]) for row in lines(path) if len(row) >= 4 and row[3] not in ('', '\\N')}


def hiragana(text):
    return ''.join(chr(ord(c) - 0x60) if '\u30a1' <= c <= '\u30f6' else c for c in text)


def plain_and_reading(transcription):
    plain = ANNOTATION.sub(lambda match: match.group(1), transcription)
    reading = ANNOTATION.sub(lambda match: match.group(2).replace('|', ''), transcription)
    if '[' in plain or ']' in plain or re.search(r'[\u3400-\u9fffA-Za-z0-9]', reading):
        return None, None
    return plain, hiragana(reading)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--candidates', required=True)
    parser.add_argument('--exports', required=True, help='directory containing the four .bz2 files')
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    root = Path(args.exports)
    words = json.loads(Path(args.candidates).read_text(encoding='utf-8'))
    japanese = read_sentence_map(root / 'jpn_sentences_detailed.tsv.bz2')
    chinese = read_sentence_map(root / 'cmn_sentences_detailed.tsv.bz2')
    links = []
    for row in lines(root / 'jpn-cmn_links.tsv.bz2'):
        if len(row) >= 2 and row[0] in japanese and row[1] in chinese:
            links.append((row[0], row[1]))

    transcriptions = {}
    for row in lines(root / 'jpn_transcriptions.tsv.bz2'):
        if len(row) < 5:
            continue
        sentence_id, _, script, reviewer, transcription = row[:5]
        if script != 'Hrkt' or reviewer in ('', '\\N'):
            continue
        plain, reading = plain_and_reading(transcription)
        if plain is not None and reading:
            transcriptions.setdefault(sentence_id, (plain, reading, reviewer))

    # Index likely terms by their first character to avoid scanning all words
    # for every sentence. Every possible match still receives manual review.
    index = {}
    for word in words:
        term = word.get('display_text') or word.get('kanji') or word.get('reading')
        if term and len(term) >= 2:
            index.setdefault(term[0], []).append((term, word))

    attached = 0
    missing_readings = 0
    for word in words:
        for key in ('example_sentence', 'example_reading', 'example_meaning_zh', 'example_source'):
            word.pop(key, None)
    # Prefer user-checked readings. A second pass adds more sentence matches
    # with the reading deliberately left empty for human completion.
    for require_reading in (True, False):
        for sentence_id, translation_id in links:
            sentence, author = japanese[sentence_id]
            transcription = transcriptions.get(sentence_id)
            has_reading = transcription is not None and transcription[0] == sentence
            if has_reading != require_reading or not 6 <= len(sentence) <= 60:
                continue
            translation, translator = chinese[translation_id]
            reviewer = transcription[2] if has_reading else None
            for character in set(sentence):
                for term, word in index.get(character, []):
                    if term not in sentence or word.get('example_source'):
                        continue
                    word.update({
                        'example_sentence': sentence,
                        'example_reading': transcription[1] if has_reading else None,
                        'example_meaning_zh': translation,
                        'example_source': {
                            'license': 'CC BY 2.0 FR',
                            'japanese_url': f'https://tatoeba.org/en/sentences/show/{sentence_id}',
                            'japanese_author': author,
                            'translation_url': f'https://tatoeba.org/en/sentences/show/{translation_id}',
                            'translation_author': translator,
                            'transcription_reviewer': reviewer,
                        },
                        'needs_review': True,
                    })
                    attached += 1
                    missing_readings += not has_reading
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(words, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{attached} of {len(words)} candidates have attributed examples; {attached - missing_readings} have checked readings, {missing_readings} need readings. All require review.')


if __name__ == '__main__':
    main()
