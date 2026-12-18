"""Build the in-app vocabulary file, preserving review warnings and attribution."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIELDS = (
    'id', 'kanji', 'display_text', 'reading', 'pitch_accent', 'pos', 'meaning_zh',
    'jlpt_level', 'scene_tag', 'register', 'freq_rank', 'context_hint',
    'example_sentence', 'example_reading', 'example_meaning_zh',
    'is_candidate', 'example_source',
)
OVERRIDABLE_FIELDS = {'display_text', 'reading', 'meaning_zh', 'context_hint'}


def local_pos(value):
    low = value.lower()
    if 'noun' in low:
        return '名词（待校对）'
    if 'verb' in low:
        return '动词（待校对）'
    if 'adjective' in low:
        return '形容词（待校对）'
    if 'adverb' in low:
        return '副词（待校对）'
    if 'interjection' in low:
        return '感叹词（待校对）'
    if 'particle' in low:
        return '助词（待校对）'
    if 'conjunction' in low:
        return '接续词（待校对）'
    if 'expression' in low or 'phrase' in low:
        return '表达（待校对）'
    if 'suffix' in low:
        return '接尾词（待校对）'
    if 'prefix' in low:
        return '接头词（待校对）'
    return '词性待校对'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', default=str(ROOT / 'src/data/life_words.json'))
    args = parser.parse_args()
    seeds = json.loads((ROOT / 'src/data/mock_life_words.json').read_text(encoding='utf-8'))
    candidates = json.loads((ROOT / 'data/life_words.candidates.json').read_text(encoding='utf-8'))
    overrides = json.loads((ROOT / 'data/life_words.overrides.json').read_text(encoding='utf-8'))
    words = []
    ids = set()
    for word in seeds:
        if word['id'] in ids:
            raise ValueError(f'duplicate ID {word["id"]}')
        ids.add(word['id'])
        words.append({**word, 'is_candidate': False, 'example_source': None})
    for candidate in candidates:
        word_id = candidate.get('id')
        if not isinstance(word_id, int) or word_id <= 0 or word_id in ids:
            raise ValueError(f'invalid or duplicate ID {word_id}')
        if not candidate.get('reading') or not candidate.get('meaning_zh') or not candidate.get('scene_tag'):
            raise ValueError(f'incomplete vocabulary record {word_id}')
        has_example = bool(candidate.get('example_sentence'))
        source = candidate.get('example_source')
        if has_example and (not isinstance(source, dict) or source.get('license') != 'CC BY 2.0 FR' or not source.get('japanese_author') or not source.get('translation_author')):
            raise ValueError(f'example attribution missing for {word_id}')
        words.append({
            'id': word_id,
            'kanji': candidate.get('kanji'),
            'display_text': candidate.get('display_text'),
            'reading': candidate['reading'],
            'pitch_accent': None,
            'pos': local_pos(candidate.get('pos', '')),
            'meaning_zh': candidate['meaning_zh'],
            'jlpt_level': candidate.get('jlpt_level'),
            'scene_tag': candidate['scene_tag'],
            'register': '待校对',
            'freq_rank': candidate.get('freq_rank'),
            'context_hint': '词义和生活场景由公开词典初筛，尚待人工校对。',
            'example_sentence': candidate.get('example_sentence') or '',
            'example_reading': candidate.get('example_reading') or '',
            'example_meaning_zh': candidate.get('example_meaning_zh') or '',
            'is_candidate': True,
            'example_source': source,
        })
        ids.add(word_id)
    if len(words) != len(seeds) + len(candidates):
        raise ValueError('not all words were imported')
    by_id = {word['id']: word for word in words}
    for raw_id, values in overrides.items():
        try:
            word_id = int(raw_id)
        except (TypeError, ValueError) as error:
            raise ValueError(f'invalid vocabulary override ID {raw_id}') from error
        if word_id not in by_id:
            raise ValueError(f'vocabulary override references missing word {word_id}')
        if not isinstance(values, dict) or not values or set(values) - OVERRIDABLE_FIELDS:
            raise ValueError(f'invalid vocabulary override fields for {word_id}')
        if any(not isinstance(value, str) or not value.strip() for value in values.values()):
            raise ValueError(f'vocabulary overrides must be non-empty strings for {word_id}')
        by_id[word_id].update(values)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(words, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    examples = sum(bool(w['example_sentence']) for w in words)
    checked_readings = sum(bool(w['example_reading']) for w in words if w['example_sentence'])
    print(f'Built {len(words)} in-app words: {len(seeds)} reviewed seeds + {len(candidates)} candidates; {examples} attributed examples ({checked_readings} with readings).')


if __name__ == '__main__':
    main()
