import type { SQLiteDatabase } from 'expo-sqlite';

import { DEFAULT_SETTINGS } from '@/types';

const fields = ['word_id', 'card_id', 'due', 'last_review', 'stability', 'stability_fast', 'difficulty', 'state', 'schedule_status', 'scheduled_days', 'learning_step', 'reps', 'lapses', 'is_archived', 'first_studied_at'] as const;
type Field = typeof fields[number];
type BackupRow = Record<Field, string | number | null>;
export interface Backup { schema_version: 1; exported_at: string; review_cards: BackupRow[]; settings: Record<string, string> }

export async function createBackup(db: SQLiteDatabase): Promise<Backup> {
  const cards = await db.getAllAsync<BackupRow>(`SELECT ${fields.join(', ')} FROM review_cards ORDER BY word_id`);
  const settings = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  return { schema_version: 1, exported_at: new Date().toISOString(), review_cards: cards, settings: Object.fromEntries(settings.map((x) => [x.key, x.value])) };
}

function isRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function isNonnegative(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value) && value >= 0; }
function isInteger(value: unknown): value is number { return isNonnegative(value) && Number.isSafeInteger(value); }
function isTime(value: unknown): boolean { return isInteger(value) && value <= 8_640_000_000_000_000; }

export async function parseBackup(text: string, db: SQLiteDatabase): Promise<Backup> {
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error('文件不是有效的 JSON'); }
  if (!isRecord(value) || value.schema_version !== 1 || typeof value.exported_at !== 'string' || !Number.isFinite(Date.parse(value.exported_at)) || !Array.isArray(value.review_cards) || !isRecord(value.settings)) throw new Error('备份格式或版本不正确');
  const settings = value.settings;
  const validNewLimit = typeof settings.daily_new_limit === 'string' && (settings.daily_new_limit === 'unlimited' || (/^\d+$/.test(settings.daily_new_limit) && Number(settings.daily_new_limit) <= 1000));
  if (!validNewLimit || typeof settings.auto_speak !== 'string' || !['true', 'false'].includes(settings.auto_speak) || typeof settings.hide_kana_default !== 'string' || !['true', 'false'].includes(settings.hide_kana_default) || typeof settings.default_card_mode !== 'string' || !['word', 'context'].includes(settings.default_card_mode)) throw new Error('备份中的设置不合法');
  const known = new Set((await db.getAllAsync<{ id: number }>('SELECT id FROM words')).map((x) => x.id));
  const seen = new Set<number>();
  for (const row of value.review_cards) {
    if (!isRecord(row) || !isInteger(row.word_id) || !known.has(row.word_id) || seen.has(row.word_id) || typeof row.card_id !== 'string' || !row.card_id || !isTime(row.due) || !(row.last_review === null || isTime(row.last_review)) || !(row.first_studied_at === null || isTime(row.first_studied_at)) || !isNonnegative(row.stability) || !isNonnegative(row.stability_fast) || !isNonnegative(row.difficulty) || row.difficulty > 10 || !isNonnegative(row.scheduled_days) || !isInteger(row.learning_step) || !isInteger(row.reps) || !isInteger(row.lapses) || ![0, 1, 2, 3].includes(row.state as number) || !['new', 'learning', 'review', 'relearning'].includes(String(row.schedule_status)) || ![0, 1].includes(row.is_archived as number)) throw new Error('备份中的复习记录不完整、无效或包含未知词条');
    seen.add(row.word_id);
  }
  return { schema_version: 1, exported_at: value.exported_at, review_cards: value.review_cards as BackupRow[], settings: Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((key) => [key, String(settings[key])])) };
}

export async function restoreBackup(db: SQLiteDatabase, backup: Backup): Promise<void> {
  await db.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.runAsync('DELETE FROM review_cards');
    for (const row of backup.review_cards) {
      await transaction.runAsync(`INSERT INTO review_cards (${fields.join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`, fields.map((field) => row[field]));
    }
    for (const [key, value] of Object.entries(backup.settings)) {
      await transaction.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value);
    }
  });
}
