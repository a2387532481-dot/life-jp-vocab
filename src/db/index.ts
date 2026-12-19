import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import appWords from '@/data/life_words.json';
import { APP_VOCABULARY_VERSION } from '@/data/vocabulary-version';
import { DEFAULT_SETTINGS, type ReviewCard, type SceneTag, type Word } from '@/types';
import { escapeLike, searchVariants } from '@/utils/search';

const wordFields = [
  'id', 'kanji', 'display_text', 'reading', 'pitch_accent', 'pos', 'meaning_zh',
  'jlpt_level', 'scene_tag', 'register', 'freq_rank', 'context_hint',
  'example_sentence', 'example_reading', 'example_meaning_zh',
  'is_candidate', 'example_source',
] as const;

export async function initializeDatabase(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync('life-jp-vocab.db');
  await db.execAsync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY, kanji TEXT, display_text TEXT, reading TEXT NOT NULL,
      pitch_accent INTEGER, pos TEXT NOT NULL, meaning_zh TEXT NOT NULL, jlpt_level TEXT,
      scene_tag TEXT NOT NULL, register TEXT NOT NULL, freq_rank INTEGER,
      context_hint TEXT NOT NULL, example_sentence TEXT NOT NULL,
      example_reading TEXT NOT NULL, example_meaning_zh TEXT NOT NULL,
      is_candidate INTEGER NOT NULL DEFAULT 0, example_source TEXT
    );
    CREATE TABLE IF NOT EXISTS review_cards (
      word_id INTEGER PRIMARY KEY REFERENCES words(id),
      card_id TEXT NOT NULL, due INTEGER NOT NULL, last_review INTEGER,
      stability REAL NOT NULL, stability_fast REAL NOT NULL, difficulty REAL NOT NULL,
      state INTEGER NOT NULL, schedule_status TEXT NOT NULL, scheduled_days REAL NOT NULL,
      learning_step INTEGER NOT NULL, reps INTEGER NOT NULL, lapses INTEGER NOT NULL,
      is_archived INTEGER NOT NULL DEFAULT 0, first_studied_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_review_cards_due ON review_cards(is_archived, due);
    CREATE INDEX IF NOT EXISTS idx_review_cards_first_studied ON review_cards(first_studied_at);
    CREATE INDEX IF NOT EXISTS idx_words_scene ON words(scene_tag);
  `);

  // Migrate databases created by earlier builds without touching review progress.
  const wordColumns = new Set((await db.getAllAsync<{ name: string }>('PRAGMA table_info(words)')).map((column) => column.name));
  if (!wordColumns.has('is_candidate')) await db.execAsync('ALTER TABLE words ADD COLUMN is_candidate INTEGER NOT NULL DEFAULT 0');
  if (!wordColumns.has('example_source')) await db.execAsync('ALTER TABLE words ADD COLUMN example_source TEXT');

  const currentVocabulary = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'vocabulary_data_version'",
  );
  const needsVocabularyImport = currentVocabulary?.value !== APP_VOCABULARY_VERSION;
  const columns = wordFields.join(', ');
  const placeholders = wordFields.map(() => '?').join(', ');
  const updates = wordFields.filter((field) => field !== 'id').map((field) => `${field} = excluded.${field}`).join(', ');
  await db.withTransactionAsync(async () => {
    if (needsVocabularyImport) {
      for (const word of appWords as Word[]) {
        await db.runAsync(
          `INSERT INTO words (${columns}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updates}`,
          wordFields.map((field) => {
            if (field === 'example_source') return word.example_source ? JSON.stringify(word.example_source) : null;
            if (field === 'is_candidate') return word.is_candidate ? 1 : 0;
            return word[field] ?? null;
          }),
        );
      }
      await db.runAsync(
        "INSERT INTO settings (key, value) VALUES ('vocabulary_data_version', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        APP_VOCABULARY_VERSION,
      );
    }
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await db.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', key, value);
    }
  });
  return db;
}

export interface SceneCount {
  scene_tag: SceneTag;
  total: number;
  due: number;
  new_words: number;
  learned: number;
  archived: number;
}

export async function getSceneCounts(db: SQLiteDatabase, now = new Date()): Promise<SceneCount[]> {
  return db.getAllAsync<SceneCount>(`
    SELECT w.scene_tag, COUNT(*) AS total,
      SUM(CASE WHEN c.is_archived = 0 AND c.first_studied_at IS NOT NULL AND c.due <= ? THEN 1 ELSE 0 END) AS due,
      SUM(CASE WHEN c.word_id IS NULL OR (c.is_archived = 0 AND c.first_studied_at IS NULL) THEN 1 ELSE 0 END) AS new_words,
      SUM(CASE WHEN c.is_archived = 0 AND c.first_studied_at IS NOT NULL THEN 1 ELSE 0 END) AS learned,
      SUM(CASE WHEN c.is_archived = 1 THEN 1 ELSE 0 END) AS archived
    FROM words w LEFT JOIN review_cards c ON c.word_id = w.id
    GROUP BY w.scene_tag
  `, now.getTime());
}

export async function getFirstWord(db: SQLiteDatabase): Promise<Word | null> {
  const row = await db.getFirstAsync<WordRow>('SELECT * FROM words ORDER BY id LIMIT 1');
  return row ? wordFromRow(row) : null;
}

export async function getWordById(db: SQLiteDatabase, wordId: number): Promise<Word | null> {
  const row = await db.getFirstAsync<WordRow>('SELECT * FROM words WHERE id = ?', wordId);
  return row ? wordFromRow(row) : null;
}

export type WordStatus = 'new' | 'learned' | 'archived';
export interface SearchResult extends Word { status: WordStatus }
export const SEARCH_PAGE_SIZE = 40;

export async function searchWords(
  db: SQLiteDatabase,
  query: string,
  options: { scene?: SceneTag; status?: WordStatus; offset?: number } = {},
): Promise<{ words: SearchResult[]; total: number }> {
  const variants = searchVariants(query);
  const fields = ['w.kanji', 'w.display_text', 'w.reading', 'w.meaning_zh'];
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (variants.length) {
    clauses.push(`(${variants.map(() => `(${fields.map((field) => `${field} LIKE ? ESCAPE '\\'`).join(' OR ')})`).join(' OR ')})`);
    for (const variant of variants) params.push(...fields.map(() => `%${escapeLike(variant)}%`));
  }
  if (options.scene) { clauses.push('w.scene_tag = ?'); params.push(options.scene); }
  const statusExpression = "CASE WHEN c.is_archived = 1 THEN 'archived' WHEN c.first_studied_at IS NOT NULL THEN 'learned' ELSE 'new' END";
  if (options.status) { clauses.push(`(${statusExpression}) = ?`); params.push(options.status); }
  const from = `FROM words w LEFT JOIN review_cards c ON c.word_id = w.id ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''}`;
  const exactMatches = variants.length ? `CASE WHEN ${variants.map(() => '(w.reading = ? OR COALESCE(w.display_text, w.kanji, w.reading) = ?)').join(' OR ')} THEN 0 ELSE 1 END,` : '';
  const [rows, count] = await Promise.all([
    db.getAllAsync<WordRow & { status: WordStatus }>(`
      SELECT w.*, ${statusExpression} AS status ${from}
      ORDER BY ${exactMatches} w.freq_rank IS NULL, w.freq_rank ASC, w.id ASC LIMIT ? OFFSET ?
    `, [...params, ...variants.flatMap((variant) => [variant, variant]), SEARCH_PAGE_SIZE, Math.max(0, Math.floor(options.offset ?? 0))]),
    db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count ${from}`, params),
  ]);
  return { words: rows.map((row) => ({ ...wordFromRow(row), status: row.status })), total: count?.count ?? 0 };
}

interface WordRow extends Omit<Word, 'is_candidate' | 'example_source'> {
  is_candidate: number;
  example_source: string | null;
}

function wordFromRow(row: WordRow): Word {
  return {
    ...row,
    is_candidate: row.is_candidate === 1,
    example_source: row.example_source ? JSON.parse(row.example_source) : null,
  };
}

interface ReviewRow {
  card_id: string;
  due: number;
  last_review: number | null;
  stability: number;
  stability_fast: number;
  difficulty: number;
  state: ReviewCard['state'];
  schedule_status: ReviewCard['scheduleStatus'];
  scheduled_days: number;
  learning_step: number;
  reps: number;
  lapses: number;
}

// Date conversion stays in the database layer; SQLite stores Unix milliseconds.
export function reviewCardFromRow(row: ReviewRow): ReviewCard {
  return {
    cardId: row.card_id, dueAt: new Date(row.due),
    lastReviewAt: row.last_review === null ? null : new Date(row.last_review),
    stability: row.stability, stabilityFast: row.stability_fast, difficulty: row.difficulty,
    state: row.state, scheduleStatus: row.schedule_status, scheduledDays: row.scheduled_days,
    learningStep: row.learning_step, reps: row.reps, lapses: row.lapses,
  };
}

export async function getReviewCard(db: SQLiteDatabase, wordId: number): Promise<ReviewCard | null> {
  const row = await db.getFirstAsync<ReviewRow>('SELECT * FROM review_cards WHERE word_id = ?', wordId);
  return row ? reviewCardFromRow(row) : null;
}

export async function saveReviewCard(db: SQLiteDatabase, wordId: number, card: ReviewCard, firstStudiedAt: Date): Promise<void> {
  await db.runAsync(`
    INSERT INTO review_cards (word_id, card_id, due, last_review, stability, stability_fast,
      difficulty, state, schedule_status, scheduled_days, learning_step, reps, lapses, first_studied_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(word_id) DO UPDATE SET card_id=excluded.card_id, due=excluded.due,
      last_review=excluded.last_review, stability=excluded.stability, stability_fast=excluded.stability_fast,
      difficulty=excluded.difficulty, state=excluded.state, schedule_status=excluded.schedule_status,
      scheduled_days=excluded.scheduled_days, learning_step=excluded.learning_step, reps=excluded.reps,
      lapses=excluded.lapses, first_studied_at=COALESCE(review_cards.first_studied_at, excluded.first_studied_at)
  `, wordId, String(card.cardId), card.dueAt.getTime(), card.lastReviewAt?.getTime() ?? null,
  card.stability, card.stabilityFast, card.difficulty, card.state, card.scheduleStatus,
  card.scheduledDays, card.learningStep, card.reps, card.lapses, firstStudiedAt.getTime());
}

export async function getSettings(db: SQLiteDatabase) {
  const keys = Object.keys(DEFAULT_SETTINGS);
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    `SELECT key, value FROM settings WHERE key IN (${keys.map(() => '?').join(', ')})`, keys,
  );
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((row) => [row.key, row.value])) };
}

// null means the user has explicitly chosen unlimited new words.
export async function getRemainingNewCount(db: SQLiteDatabase, now = new Date()): Promise<number | null> {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const settings = await getSettings(db);
  if (settings.daily_new_limit === 'unlimited') return null;
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM review_cards WHERE first_studied_at >= ? AND first_studied_at < ?', start, end,
  );
  const limit = Number(settings.daily_new_limit);
  return Math.max(0, (Number.isInteger(limit) && limit >= 0 ? limit : 20) - (row?.count ?? 0));
}

export interface HomeStats {
  total: number;
  learned: number;
  archived: number;
  newToday: number;
  studiedToday: number;
  dailyGoal: number | null;
  remainingToday: number | null;
}

export async function getHomeStats(db: SQLiteDatabase, now = new Date()): Promise<HomeStats> {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const [row, settings] = await Promise.all([
    db.getFirstAsync<Omit<HomeStats, 'dailyGoal' | 'remainingToday'>>(`
      SELECT COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN c.is_archived = 0 AND c.first_studied_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS learned,
        COALESCE(SUM(CASE WHEN c.is_archived = 1 THEN 1 ELSE 0 END), 0) AS archived,
        COALESCE(SUM(CASE WHEN c.first_studied_at >= ? AND c.first_studied_at < ? THEN 1 ELSE 0 END), 0) AS newToday,
        COALESCE(SUM(CASE WHEN c.last_review >= ? AND c.last_review < ? AND c.first_studied_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS studiedToday
      FROM words w LEFT JOIN review_cards c ON c.word_id = w.id
    `, start, end, start, end),
    getSettings(db),
  ]);
  const stats = row ?? { total: 0, learned: 0, archived: 0, newToday: 0, studiedToday: 0 };
  const limit = Number(settings.daily_new_limit);
  const dailyGoal = settings.daily_new_limit === 'unlimited' ? null : Number.isInteger(limit) && limit >= 0 ? limit : 20;
  return { ...stats, dailyGoal, remainingToday: dailyGoal === null ? null : Math.max(0, dailyGoal - stats.newToday) };
}

export interface StudyAvailability {
  newWords: number;
  remainingToday: number | null;
  nextReviewAt: number | null;
  earlyReviewWords: number;
}

export async function getStudyAvailability(db: SQLiteDatabase, scene?: SceneTag, now = new Date()): Promise<StudyAvailability> {
  const sceneFilter = scene ?? null;
  const row = await db.getFirstAsync<{ new_words: number; next_review: number | null; early_review_words: number }>(`
    SELECT
      SUM(CASE WHEN c.word_id IS NULL OR (c.is_archived = 0 AND c.first_studied_at IS NULL) THEN 1 ELSE 0 END) AS new_words,
      MIN(CASE WHEN c.is_archived = 0 AND c.first_studied_at IS NOT NULL AND c.due > ? THEN c.due END) AS next_review,
      SUM(CASE WHEN c.is_archived = 0 AND c.first_studied_at IS NOT NULL AND c.due > ? THEN 1 ELSE 0 END) AS early_review_words
    FROM words w LEFT JOIN review_cards c ON c.word_id = w.id
    WHERE (? IS NULL OR w.scene_tag = ?)
  `, now.getTime(), now.getTime(), sceneFilter, sceneFilter);
  return { newWords: row?.new_words ?? 0, remainingToday: await getRemainingNewCount(db, now), nextReviewAt: row?.next_review ?? null, earlyReviewWords: row?.early_review_words ?? 0 };
}

// Early review is explicit and never consumes the new-word target or includes skipped cards.
export async function getEarlyReviewQueue(db: SQLiteDatabase, scene?: SceneTag, now = new Date()): Promise<Word[]> {
  const sceneFilter = scene ?? null;
  const rows = await db.getAllAsync<WordRow>(`
    SELECT w.* FROM words w JOIN review_cards c ON c.word_id = w.id
    WHERE c.is_archived = 0 AND c.first_studied_at IS NOT NULL AND c.due > ?
      AND (? IS NULL OR w.scene_tag = ?)
    ORDER BY c.due ASC, w.id ASC LIMIT 20
  `, now.getTime(), sceneFilter, sceneFilter);
  return rows.map(wordFromRow);
}

export async function getStudyQueue(db: SQLiteDatabase, scene?: SceneTag, now = new Date(), extraNew = false): Promise<Word[]> {
  const remaining = await getRemainingNewCount(db, now);
  // Unlimited learning and explicit extra sessions load manageable batches.
  const batchSize = extraNew || remaining === null ? 20 : remaining;
  const sceneFilter = scene ?? null;
  const dueRows = await db.getAllAsync<WordRow>(`
    SELECT w.* FROM words w JOIN review_cards c ON c.word_id = w.id
    WHERE c.is_archived = 0 AND c.first_studied_at IS NOT NULL AND c.due <= ?
      AND (? IS NULL OR w.scene_tag = ?)
    ORDER BY c.due ASC, w.id ASC
  `, now.getTime(), sceneFilter, sceneFilter);
  const freshRows = await db.getAllAsync<WordRow>(`
    SELECT w.* FROM words w LEFT JOIN review_cards c ON c.word_id = w.id
    WHERE (c.word_id IS NULL OR (c.is_archived = 0 AND c.first_studied_at IS NULL))
      AND (? IS NULL OR w.scene_tag = ?)
    ORDER BY w.freq_rank IS NULL, w.freq_rank ASC, w.id ASC LIMIT ?
  `, sceneFilter, sceneFilter, batchSize);
  return [...dueRows, ...freshRows].map(wordFromRow);
}

export async function setArchived(db: SQLiteDatabase, wordId: number, archived: boolean, card: ReviewCard): Promise<void> {
  await db.runAsync(`
    INSERT INTO review_cards (word_id, card_id, due, last_review, stability, stability_fast, difficulty,
      state, schedule_status, scheduled_days, learning_step, reps, lapses, is_archived)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(word_id) DO UPDATE SET is_archived = excluded.is_archived
  `, wordId, String(card.cardId), card.dueAt.getTime(), card.lastReviewAt?.getTime() ?? null,
  card.stability, card.stabilityFast, card.difficulty, card.state, card.scheduleStatus,
  card.scheduledDays, card.learningStep, card.reps, card.lapses, archived ? 1 : 0);
}

export async function setSetting(db: SQLiteDatabase, key: keyof typeof DEFAULT_SETTINGS, value: string): Promise<void> {
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value);
}

export async function restoreAllArchived(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('UPDATE review_cards SET is_archived = 0 WHERE is_archived = 1');
}
