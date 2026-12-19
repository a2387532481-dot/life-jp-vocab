"""Regression checks for vocabulary labels, editorial overrides and shipped data."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from build_app_vocabulary import ROOT, apply_overrides, local_pos


class VocabularyTests(unittest.TestCase):
    def test_part_of_speech_regressions(self):
        cases = {
            'adverb (fukushi)': '副词（待校对）',
            'adjective (keiyoushi)': 'い形容词（待校对）',
            'adjectival nouns or quasi-adjectives (keiyodoshi), noun (common) (futsuumeishi)': 'な形容词・名词（待校对）',
            'noun (common) (futsuumeishi), noun or participle which takes the aux. verb suru': '名词・する动词（待校对）',
            "Godan verb with 'su' ending, transitive verb": '五段动词（待校对）',
            'Ichidan verb, intransitive verb': '一段动词（待校对）',
            'Ichidan verb - zuru verb (alternative form of -jiru verbs)': '动词（待校对）',
            'noun or verb acting prenominally': '连体修饰语（待校对）',
            'noun (common) (futsuumeishi), counter': '名词・助数词（待校对）',
            'particle, conjunction': '助词・接续词（待校对）',
            "nouns which may take the genitive case particle 'no'": '名词（待校对）',
            "adverb taking the 'to' particle": '副词（待校对）',
            '': '词性待校对',
        }
        for source, expected in cases.items():
            with self.subTest(source=source):
                self.assertEqual(local_pos(source), expected)

    def test_suppression_clears_the_entire_example(self):
        original = {
            'id': 1, 'is_candidate': True, 'example_sentence': 'wrong match',
            'example_reading': 'reading', 'example_meaning_zh': 'translation',
            'example_source': {'license': 'CC BY 2.0 FR'},
        }
        words = [copy.deepcopy(original)]
        apply_overrides(words, {'1': {'example_sentence': ''}})
        for field in ('example_sentence', 'example_reading', 'example_meaning_zh'):
            self.assertEqual(words[0][field], '')
        self.assertIsNone(words[0]['example_source'])
        self.assertTrue(words[0]['is_candidate'])
        self.assertEqual(words[0]['id'], 1)
        # A scene correction must preserve the attribution of a retained example.
        words = [copy.deepcopy(original)]
        apply_overrides(words, {'1': {'scene_tag': 'katakana'}})
        self.assertEqual(words[0]['example_source'], original['example_source'])

    def test_invalid_overrides_are_rejected(self):
        cases = [
            {'2': {'scene_tag': 'dining'}},
            {'1': {'scene_tag': 'unknown'}},
            {'1': {'meaning_zh': ''}},
            {'1': {'reading': None}},
            {'1': {'is_candidate': False}},
            {'1': {'example_source': None}},
            {'1': {'example_sentence': 'replacement with stale attribution'}},
            {'1': {'example_sentence': None}},
            {'1': {}},
        ]
        for overrides in cases:
            with self.subTest(overrides=overrides), self.assertRaises(ValueError):
                apply_overrides([{'id': 1}], overrides)

    def test_shipped_bank_is_reproducible(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'life_words.json'
            subprocess.run(
                [sys.executable, str(ROOT / 'scripts/build_app_vocabulary.py'), '--output', str(output)],
                check=True, capture_output=True,
            )
            self.assertEqual(
                output.read_bytes(), (ROOT / 'src/data/life_words.json').read_bytes(),
            )
        output_text = (ROOT / 'src/data/life_words.json').read_text(encoding='utf-8')
        words = json.loads(output_text)
        self.assertNotIn('\ufffd', output_text)
        self.assertEqual(len(words), len({word['id'] for word in words}))
        self.assertEqual({word['scene_tag'] for word in words}, {
            'konbini', 'transit', 'dining', 'clinic', 'daily_spoken', 'admin', 'katakana',
        })

    def test_ids_review_flags_and_retained_attribution(self):
        words = json.loads((ROOT / 'src/data/life_words.json').read_text(encoding='utf-8'))
        seeds = json.loads((ROOT / 'src/data/mock_life_words.json').read_text(encoding='utf-8'))
        candidates = json.loads((ROOT / 'data/life_words.candidates.json').read_text(encoding='utf-8'))
        self.assertEqual([w['id'] for w in words], [w['id'] for w in seeds + candidates])
        by_id = {word['id']: word for word in words}
        for seed in seeds:
            self.assertEqual(by_id[seed['id']], {**seed, 'is_candidate': False, 'example_source': None})
        for candidate in candidates:
            word = by_id[candidate['id']]
            self.assertTrue(word['is_candidate'])
            if word['example_sentence']:
                for field in ('example_sentence', 'example_reading', 'example_meaning_zh', 'example_source'):
                    self.assertEqual(word[field], candidate.get(field) or '')
            else:
                self.assertEqual(word['example_reading'], '')
                self.assertEqual(word['example_meaning_zh'], '')
                self.assertIsNone(word['example_source'])


if __name__ == '__main__':
    unittest.main()
