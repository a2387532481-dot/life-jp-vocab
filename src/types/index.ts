import type { DefaultSchedulerCard } from 'ts-fsrs';

export type SceneTag = 'konbini' | 'transit' | 'dining' | 'clinic' | 'daily_spoken' | 'admin' | 'katakana';
export type RegisterType = '口语' | '店员礼貌' | '看板书面' | '待校对';
export type CardMode = 'word' | 'context';

export interface Word {
  id: number;
  kanji: string | null;
  display_text?: string | null;
  reading: string;
  pitch_accent: number | null;
  pos: string;
  meaning_zh: string;
  jlpt_level: string | null;
  scene_tag: SceneTag;
  register: RegisterType;
  freq_rank: number | null;
  context_hint: string;
  example_sentence: string;
  example_reading: string;
  example_meaning_zh: string;
  is_candidate?: boolean;
  example_source?: ExampleSource | null;
}

export interface ExampleSource {
  license: 'CC BY 2.0 FR';
  japanese_url: string;
  japanese_author: string;
  translation_url: string;
  translation_author: string;
  transcription_reviewer: string | null;
}

export type ReviewCard = DefaultSchedulerCard;

export interface AppSettings {
  daily_new_limit: string;
  auto_speak: string;
  hide_kana_default: string;
  default_card_mode: CardMode;
}

export const DEFAULT_SETTINGS: AppSettings = {
  daily_new_limit: '20',
  auto_speak: 'false',
  hide_kana_default: 'true',
  default_card_mode: 'word',
};

export const SCENES: { tag: SceneTag; label: string }[] = [
  { tag: 'konbini', label: '便利店与超市' },
  { tag: 'transit', label: '电车与街头招牌' },
  { tag: 'dining', label: '餐厅与点单' },
  { tag: 'clinic', label: '医院与药局' },
  { tag: 'daily_spoken', label: '日常口语救场' },
  { tag: 'admin', label: '役所与生活手续' },
  { tag: 'katakana', label: '片假名外来语' },
];
