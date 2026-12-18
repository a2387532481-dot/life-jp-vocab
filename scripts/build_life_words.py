"""Extract review candidates from Tomoshi's open SQLite data (Python standard library).

The source does not supply licensed Japanese example sentences/readings. This script
therefore emits candidates with explicit missing fields; it never installs them into
the app or labels them as a finished life-vocabulary dataset.
"""
import argparse
import json
import sqlite3
from collections import Counter
from pathlib import Path

KEYWORDS = {
    'konbini': ['超市', '便利店', '购物', '收银', '结账', '商品', '包装', '零食', '饮料', '食品', '价格', '购买', '销售', '付款', '塑料袋', '打折', '便当', '商店', '店员', '顾客', '售货', '收据', '找零', '折扣', '商品券', '洗发水', '保质期'],
    'transit': ['车站', '电车', '列车', '公交', '地铁', '铁路', '车票', '乘车', '交通', '道路', '路口', '站台', '检票', '停车', '信号灯', '火车', '出租车', '巴士', '机场', '车厢', '时刻表', '行人', '车道', '人行道', '转乘', '换乘', '通勤', '车费', '售票', '车门'],
    'dining': ['餐厅', '餐馆', '料理', '饭店', '菜单', '点菜', '点餐', '饮食', '餐具', '食物', '酒馆', '筷子', '调味', '用餐', '菜肴', '菜品', '饮料', '咖啡', '面包', '饮用', '米饭', '蔬菜', '肉类', '厨师', '食堂', '食材', '酒吧', '汤匙'],
    'clinic': ['医院', '诊所', '医生', '患者', '病人', '药物', '药品', '处方', '治疗', '症状', '疾病', '药房', '体检', '就医', '药店', '医疗', '牙医', '牙科', '发烧', '感冒', '过敏', '血压', '护士', '药剂师', '医师', '检查身体', '止痛'],
    'daily_spoken': ['日常用语', '口语', '寒暄', '语气', '说话', '口头', '会话', '交谈', '礼貌', '道歉', '感谢', '打招呼', '表达感谢', '请求原谅', '聊天', '随口', '对话', '问候', '回应', '拜托', '客气'],
    'admin': ['银行', '政府', '行政', '住址', '邮局', '快递', '垃圾', '保险', '税金', '税务', '证件', '邮寄', '账户', '手续', '邮政', '护照', '在留', '签证', '登记', '申请书', '证明书', '缴费', '存款', '汇款', '手续费', '账户', '寄件', '收件', '居住证'],
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--database', required=True, help='tomoshi-dict-open.db path')
    parser.add_argument('--output', required=True, help='candidate JSON path')
    parser.add_argument('--limit', type=int, default=2500)
    args = parser.parse_args()
    db_path = Path(args.database).resolve()
    if not db_path.is_file():
        parser.error('source database not found')
    con = sqlite3.connect(db_path.as_uri() + '?mode=ro', uri=True)
    con.row_factory = sqlite3.Row
    licenses = dict(con.execute("SELECT table_name, license FROM table_licenses WHERE table_name IN ('entries', 'zh_defs', 'freq_rank')"))
    if any(licenses.get(name) != 'CC-BY-SA-4.0' for name in ('entries', 'zh_defs', 'freq_rank')):
        raise ValueError('source table licenses differ from the expected CC BY-SA 4.0')
    rows = con.execute("""SELECT e.id, e.data, z.data AS chinese, f.rank
      FROM entries e JOIN zh_defs z ON z.entry_id=e.id AND z.locale='zh-CN'
      JOIN freq_rank f ON f.entry_id=e.id ORDER BY f.rank, e.id""")
    candidates = []
    for row in rows:
        entry, translations = json.loads(row['data']), json.loads(row['chinese'])
        glosses = [g.get('text', '') for sense in translations.get('senses', {}).values() for g in sense.get('glosses', []) if g.get('text')]
        meaning = '；'.join(glosses[:3])
        scene = next((tag for tag, words in KEYWORDS.items() if any(word in meaning for word in words)), None)
        kana = entry.get('kana', [])
        if not scene or not kana or not meaning:
            continue
        kanji = entry.get('kanji', [])
        primary = kanji[0]['text'] if kanji else None
        reading = kana[0]['text']
        is_katakana = any('\u30a0' <= char <= '\u30ff' for char in reading)
        senses = entry.get('senses', [])
        candidates.append({
            'id': int(row['id']), 'kanji': primary,
            'display_text': reading if primary is None and is_katakana else None,
            'reading': reading, 'pitch_accent': None,
            'pos': ', '.join(senses[0].get('pos', [])) if senses else '',
            'meaning_zh': meaning, 'jlpt_level': entry.get('jlpt_level'),
            'scene_tag': scene, 'register': None, 'freq_rank': row['rank'],
            'context_hint': None, 'example_sentence': None, 'example_reading': None,
            'example_meaning_zh': None, 'needs_review': True,
        })
        if len(candidates) >= args.limit:
            break
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(candidates, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{len(candidates)} candidates (not ready for app): {dict(Counter(x["scene_tag"] for x in candidates))}')


if __name__ == '__main__':
    main()
