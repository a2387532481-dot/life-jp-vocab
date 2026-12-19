// Exercise the actual TypeScript data layer against Node's in-memory SQLite.
// The small adapter replaces Expo's device-only SQLite binding for this test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');

const native = new DatabaseSync(':memory:');
// Simulate the schema from the earlier test build before candidate metadata columns existed.
native.exec(`
  CREATE TABLE words (
    id INTEGER PRIMARY KEY, kanji TEXT, display_text TEXT, reading TEXT NOT NULL,
    pitch_accent INTEGER, pos TEXT NOT NULL, meaning_zh TEXT NOT NULL, jlpt_level TEXT,
    scene_tag TEXT NOT NULL, register TEXT NOT NULL, freq_rank INTEGER,
    context_hint TEXT NOT NULL, example_sentence TEXT NOT NULL,
    example_reading TEXT NOT NULL, example_meaning_zh TEXT NOT NULL
  );
  CREATE TABLE review_cards (
    word_id INTEGER PRIMARY KEY REFERENCES words(id), card_id TEXT NOT NULL, due INTEGER NOT NULL,
    last_review INTEGER, stability REAL NOT NULL, stability_fast REAL NOT NULL, difficulty REAL NOT NULL,
    state INTEGER NOT NULL, schedule_status TEXT NOT NULL, scheduled_days REAL NOT NULL,
    learning_step INTEGER NOT NULL, reps INTEGER NOT NULL, lapses INTEGER NOT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0, first_studied_at INTEGER
  );
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);
const params = (args) => args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
const db = {
  execAsync: async (sql) => native.exec(sql),
  runAsync: async (sql, ...args) => native.prepare(sql).run(...params(args)),
  getAllAsync: async (sql, ...args) => native.prepare(sql).all(...params(args)),
  getFirstAsync: async (sql, ...args) => native.prepare(sql).get(...params(args)) ?? null,
};
db.withTransactionAsync = async (task) => {
  native.exec('BEGIN');
  try { await task(); native.exec('COMMIT'); } catch (error) { native.exec('ROLLBACK'); throw error; }
};
db.withExclusiveTransactionAsync = (task) => db.withTransactionAsync(() => task(db));

const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const localRequire = (id) => {
    if (id === 'expo-sqlite') return { openDatabaseAsync: async () => db };
    if (id.startsWith('@/')) {
      const target = path.join('src', id.slice(2));
      if (target.endsWith('.json')) return require(path.resolve(target));
      return load(fs.existsSync(`${target}.ts`) ? `${target}.ts` : path.join(target, 'index.ts'));
    }
    return require(id);
  };
  new Function('require', 'module', 'exports', js)(localRequire, module, module.exports);
  return module.exports;
}

async function main() {
  const data = load('src/db/index.ts');
  const backup = load('src/db/backup.ts');
  const fsrs = load('src/fsrs/index.ts');
  await data.initializeDatabase();
  assert.equal(native.prepare('SELECT COUNT(*) AS count FROM words').get().count, 1659);
  assert.equal(native.prepare('SELECT COUNT(*) AS count FROM words WHERE is_candidate = 1').get().count, 1629);
  assert.ok(native.prepare("SELECT 1 FROM pragma_table_info('words') WHERE name='example_source'").get());
  assert.equal(native.prepare("SELECT value FROM settings WHERE key='vocabulary_data_version'").get().value, '4');
  assert.equal(native.prepare('SELECT reading FROM words WHERE id=1004').get().reading, 'ぜいぬき');
  assert.equal(native.prepare('SELECT reading, meaning_zh FROM words WHERE id=1382060').get().reading, 'ぜいびき');
  assert.equal(native.prepare('SELECT meaning_zh FROM words WHERE id=1382060').get().meaning_zh, '税后；扣除税款后的（收入、利润等）');
  const now = new Date('2026-12-18T12:00:00');
  const queue = await data.getStudyQueue(db, undefined, now);
  assert.equal(queue.length, 20);
  assert.ok(queue.every((word, i) => i === 0 || (queue[i - 1].freq_rank ?? Infinity) <= (word.freq_rank ?? Infinity)));
  const clinicQueue = await data.getStudyQueue(db, 'clinic', now);
  assert.ok(clinicQueue.length <= 20 && clinicQueue.every((word) => word.scene_tag === 'clinic'));
  const candidate = queue.find((word) => word.is_candidate);
  assert.ok(candidate, 'high-frequency candidates should be available in the new-word queue');
  const candidateId = candidate.id;
  const initial = await fsrs.newCard(candidateId, now);
  await data.setArchived(db, candidateId, true, initial);
  assert.equal(await data.getRemainingNewCount(db, now), 20);
  assert.ok(!(await data.getStudyQueue(db, undefined, now)).some((word) => word.id === candidateId));
  await data.setArchived(db, candidateId, false, initial);
  const reviewed = await fsrs.reviewCard(initial, 1, now);
  await data.saveReviewCard(db, candidateId, reviewed, now);
  assert.equal(await data.getRemainingNewCount(db, now), 19);
  assert.equal((await data.getStudyQueue(db, undefined, new Date(reviewed.dueAt.getTime() + 1)))[0].id, candidateId);
  await data.setArchived(db, 1002, true, await fsrs.newCard(1002, now));

  // Reproduce a learner who used the daily target while every card is due tomorrow.
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60_000);
  const currentCards = native.prepare('SELECT * FROM review_cards ORDER BY word_id').all();
  native.prepare('UPDATE review_cards SET due = ?').run(tomorrow.getTime());
  await data.setSetting(db, 'daily_new_limit', '1');
  assert.equal(await data.getRemainingNewCount(db, now), 0);
  assert.equal((await data.getStudyQueue(db, undefined, now)).length, 0);
  const ended = await data.getStudyAvailability(db, undefined, now);
  assert.equal(ended.remainingToday, 0);
  assert.ok(ended.newWords > 20);
  assert.equal(ended.nextReviewAt, tomorrow.getTime());
  const extra = await data.getStudyQueue(db, undefined, now, true);
  assert.equal(extra.length, 20, 'learners can explicitly continue beyond their daily target');
  assert.ok(extra.every((word) => word.id !== candidateId && word.id !== 1002));
  assert.ok((await data.getStudyQueue(db, 'clinic', now, true)).every((word) => word.scene_tag === 'clinic'));
  assert.equal((await data.getSettings(db)).daily_new_limit, '1', 'extra sessions do not change the saved target');

  // A zero target still allows scheduled reviews and an explicit extra session.
  await data.setSetting(db, 'daily_new_limit', '0');
  native.prepare('UPDATE review_cards SET due = ? WHERE word_id = ?').run(now.getTime(), candidateId);
  assert.deepEqual((await data.getStudyQueue(db, undefined, now)).map((word) => word.id), [candidateId]);
  const extraWithReview = await data.getStudyQueue(db, undefined, now, true);
  assert.equal(extraWithReview.length, 21);
  assert.equal(extraWithReview[0].id, candidateId);

  await data.setSetting(db, 'daily_new_limit', 'unlimited');
  assert.equal(await data.getRemainingNewCount(db, now), null);
  assert.equal((await data.getStudyQueue(db, undefined, now)).length, 21);
  const unlimitedBackup = await backup.parseBackup(JSON.stringify(await backup.createBackup(db)), db);
  assert.equal(unlimitedBackup.settings.daily_new_limit, 'unlimited');
  await data.setSetting(db, 'daily_new_limit', '20');
  await backup.restoreBackup(db, unlimitedBackup);
  assert.equal((await data.getSettings(db)).daily_new_limit, 'unlimited');
  for (const row of currentCards) native.prepare('UPDATE review_cards SET due = ? WHERE word_id = ?').run(row.due, row.word_id);

  await data.setSetting(db, 'daily_new_limit', '8');

  const original = await backup.createBackup(db);
  const parsed = await backup.parseBackup(JSON.stringify(original), db);
  native.exec('DELETE FROM review_cards');
  await data.setSetting(db, 'daily_new_limit', '77');
  await backup.restoreBackup(db, parsed);
  const restored = await backup.createBackup(db);
  assert.deepEqual(restored.review_cards, original.review_cards);
  assert.deepEqual(restored.settings, original.settings);

  const invalid = [
    'invalid',
    JSON.stringify({ ...original, schema_version: 99 }),
    JSON.stringify({ ...original, settings: { ...original.settings, auto_speak: true } }),
    JSON.stringify({ ...original, review_cards: [{ ...original.review_cards[0], word_id: 999999 }] }),
    JSON.stringify({ ...original, review_cards: [original.review_cards[0], original.review_cards[0]] }),
  ];
  for (const sample of invalid) await assert.rejects(() => backup.parseBackup(sample, db));
  await assert.rejects(() => backup.restoreBackup(db, { ...parsed, review_cards: [...parsed.review_cards, parsed.review_cards[0]] }));
  assert.deepEqual((await backup.createBackup(db)).review_cards, original.review_cards);
  // Simulate the previous vocabulary version on an installation with progress.
  native.prepare("UPDATE settings SET value = '3' WHERE key = 'vocabulary_data_version'").run();
  native.prepare("UPDATE words SET scene_tag = 'transit' WHERE id = 1524880").run();
  native.prepare("UPDATE words SET example_sentence = '彼女は赤いスカートをはいていた。' WHERE id = 1036360").run();
  await data.initializeDatabase();
  assert.equal(native.prepare("SELECT value FROM settings WHERE key = 'vocabulary_data_version'").get().value, '4');
  assert.equal(native.prepare('SELECT scene_tag FROM words WHERE id = 1524880').get().scene_tag, 'dining');
  assert.equal(native.prepare('SELECT example_sentence FROM words WHERE id = 1036360').get().example_sentence, '');
  const upgraded = await backup.createBackup(db);
  assert.deepEqual(upgraded.review_cards, original.review_cards);
  assert.deepEqual(upgraded.settings, original.settings);
  native.prepare("UPDATE words SET meaning_zh = '本地编辑保留' WHERE id = 1001").run();
  await data.initializeDatabase();
  assert.deepEqual((await backup.createBackup(db)).review_cards, original.review_cards);
  assert.equal(native.prepare('SELECT meaning_zh FROM words WHERE id = 1001').get().meaning_zh, '本地编辑保留');
  await require('./test_learning_features.cjs')({ data, backup, fsrs, db, native });
  console.log('Vocabulary migration/import, review preservation, one-time versioned upsert, queue, archive and backup checks passed.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
