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
OVERRIDABLE_FIELDS = {
    'display_text', 'reading', 'meaning_zh', 'context_hint', 'scene_tag', 'pos',
    'example_sentence',
}
SCENES = {'konbini', 'transit', 'dining', 'clinic', 'daily_spoken', 'admin', 'katakana'}


def local_pos(value):
    low = value.lower()
    labels = []
    if 'expression' in low or 'phrase' in low:
        labels.append('表达')
    if 'adjectival nouns' in low:
        labels.append('な形容词')
    if 'adjective (keiyoushi)' in low:
        labels.append('い形容词')
    if 'adverb' in low:
        labels.append('副词')
    if 'noun (common)' in low or 'nouns which may take' in low:
        labels.append('名词')
    if 'suru' in low:
        labels.append('する动词')
    elif 'zuru verb' in low:
        labels.append('动词')
    elif 'ichidan verb' in low:
        labels.append('一段动词')
    elif 'godan verb' in low:
        labels.append('五段动词')
    elif 'transitive verb' in low:
        labels.append('动词')
    if 'interjection' in low:
        labels.append('感叹词')
    # Usage notes mention particles without classifying the word as one.
    if any(tag.strip() == 'particle' for tag in low.split(',')):
        labels.append('助词')
    if 'counter' in low:
        labels.append('助数词')
    if 'conjunction' in low:
        labels.append('接续词')
    if 'suffix' in low:
        labels.append('接尾词')
    if 'prefix' in low:
        labels.append('接头词')
    if 'acting prenominally' in low:
        labels.append('连体修饰语')
    return '・'.join(labels) + '（待校对）' if labels else '词性待校对'


def apply_overrides(words, overrides):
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
        for field, value in values.items():
            if field == 'example_sentence':
                # Only suppress unsuitable matches here. Replacing an example
                # would also require new attribution and a translation.
                if value != '':
                    raise ValueError(f'example override can only suppress an example for {word_id}')
            elif not isinstance(value, str) or not value.strip():
                raise ValueError(f'vocabulary overrides must be non-empty strings for {word_id}')
        if 'scene_tag' in values and values['scene_tag'] not in SCENES:
            raise ValueError(f'invalid vocabulary override scene for {word_id}')
        word = by_id[word_id]
        word.update(values)
        if values.get('example_sentence') == '':
            word.update(example_reading='', example_meaning_zh='', example_source=None)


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
    apply_overrides(words, overrides)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(words, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    examples = sum(bool(w['example_sentence']) for w in words)
    attributed_examples = sum(bool(w['example_sentence']) and bool(w['example_source']) for w in words)
    checked_readings = sum(bool(w['example_reading']) for w in words if w['example_sentence'])
    print(f'Built {len(words)} in-app words: {len(seeds)} seeds + {len(candidates)} candidates; {examples} examples ({attributed_examples} attributed, {checked_readings} with readings).')


if __name__ == '__main__':
    main()
