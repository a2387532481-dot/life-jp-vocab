"""Compile reviewed candidates into the app schema without changing existing IDs."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIELDS = ('id', 'kanji', 'display_text', 'reading', 'pitch_accent', 'pos', 'meaning_zh', 'jlpt_level', 'scene_tag', 'register', 'freq_rank', 'context_hint', 'example_sentence', 'example_reading', 'example_meaning_zh')
SCENES = {'konbini', 'transit', 'dining', 'clinic', 'daily_spoken', 'admin', 'katakana'}
REGISTERS = {'口语', '店员礼貌', '看板书面'}


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def checked_word(item):
    if not isinstance(item, dict) or not isinstance(item.get('id'), int) or isinstance(item['id'], bool) or item['id'] <= 0:
        raise ValueError('Each word needs a positive integer id')
    for field in ('reading', 'pos', 'meaning_zh', 'context_hint', 'example_sentence', 'example_reading', 'example_meaning_zh'):
        if not isinstance(item.get(field), str) or not item[field].strip():
            raise ValueError(f"Word {item['id']}: missing {field}")
    for field in ('kanji', 'display_text', 'jlpt_level'):
        if item.get(field) is not None and not isinstance(item[field], str):
            raise ValueError(f"Word {item['id']}: invalid {field}")
    for field in ('pitch_accent', 'freq_rank'):
        if item.get(field) is not None and (not isinstance(item[field], int) or isinstance(item[field], bool) or item[field] < 0):
            raise ValueError(f"Word {item['id']}: invalid {field}")
    if item.get('scene_tag') not in SCENES or item.get('register') not in REGISTERS:
        raise ValueError(f"Word {item['id']}: invalid scene or register")
    if item.get('jlpt_level') is not None and item['jlpt_level'] not in ('N1', 'N2', 'N3', 'N4', 'N5'):
        raise ValueError(f"Word {item['id']}: invalid JLPT label")
    return {field: item.get(field) for field in FIELDS}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reviewed', required=True, help='candidate list, with reviewed items marked needs_review=false')
    parser.add_argument('--output', required=True, help='output JSON (outside the app until reviewed)')
    parser.add_argument('--attribution', required=True, help='per-example attribution JSON')
    parser.add_argument('--min-words', type=int, default=1500)
    args = parser.parse_args()
    if args.min_words < 1:
        parser.error('--min-words must be positive')
    seed = read_json(ROOT / 'src/data/mock_life_words.json')
    manual = read_json(ROOT / 'scripts/sign_and_counter.json')
    candidates = read_json(args.reviewed)
    if not all(isinstance(x, list) for x in (seed, manual, candidates)):
        raise ValueError('Input files must contain JSON arrays')
    result, sources, ids = [], [], set()
    for item in seed + manual + [word for word in candidates if isinstance(word, dict) and word.get('needs_review') is False]:
        word = checked_word(item)
        if word['id'] in ids:
            raise ValueError(f"Duplicate word ID: {word['id']}")
        if item not in seed:
            source = item.get('example_source')
            tatoeba_source = isinstance(source, dict) and source.get('license') == 'CC BY 2.0 FR' and all(source.get(key) for key in ('japanese_author', 'japanese_url', 'translation_author', 'translation_url'))
            original_source = isinstance(source, dict) and source.get('license') == 'CC BY-SA 4.0' and source.get('kind') == 'original' and source.get('author')
            if not (tatoeba_source or original_source):
                raise ValueError(f"Word {word['id']}: missing example attribution")
            sources.append({'word_id': word['id'], **source})
        ids.add(word['id'])
        result.append(word)
    if len(result) < args.min_words:
        raise ValueError(f'Only {len(result)} reviewed words; at least {args.min_words} required')
    if len(result) > 2500:
        raise ValueError('More than 2500 words; select a smaller reviewed set')
    for destination, content in ((args.output, result), (args.attribution, sources)):
        path = Path(destination)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Compiled {len(result)} reviewed words and {len(sources)} source records.')


if __name__ == '__main__':
    main()
