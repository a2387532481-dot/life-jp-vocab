const assert = require('node:assert/strict');

// Run by test_backup.cjs with the actual data layer and its in-memory SQLite adapter.
module.exports = async function testLearningFeatures({ data, backup, fsrs, db, native }) {
  // These fixtures use the harness's in-memory database and run after its migration checks.
  {
    native.exec('DELETE FROM review_cards');
    await data.setSetting(db, 'daily_new_limit', '3');
    const snapshot = await backup.createBackup(db);
    const firstPage = await data.searchWords(db, '');
    const secondPage = await data.searchWords(db, '', { offset: data.SEARCH_PAGE_SIZE });
    assert.equal(firstPage.total, 1659);
    assert.equal(firstPage.words.length, 40);
    assert.equal(new Set([...firstPage.words, ...secondPage.words].map((word) => word.id)).size, 80);
    assert.ok(firstPage.words.every((word) => word.status === 'new' && typeof word.is_candidate === 'boolean'));
    assert.equal((await data.searchWords(db, '', { status: 'learned' })).total, 0);
    assert.ok((await data.searchWords(db, '', { scene: 'clinic' })).words.every((word) => word.scene_tag === 'clinic'));
    for (const query of ['温める', 'あたためる', 'アタタメル', '  ｱﾀﾀﾒﾙ  ', '加热']) {
      assert.ok((await data.searchWords(db, query)).words.some((word) => word.id === 1002), query);
    }
    assert.ok((await data.searchWords(db, 'ﾚｼﾞﾌﾞｸﾛ')).words.some((word) => word.id === 1001));
    assert.equal((await data.searchWords(db, "' OR 1=1 --")).total, 0);
    assert.equal((await data.searchWords(db, 'no-such-word-987654321')).total, 0);
    assert.equal(await data.getWordById(db, 999999999), null);
    assert.equal((await data.getWordById(db, 1002)).reading, 'あたためる');
    assert.deepEqual((await backup.createBackup(db)).review_cards, snapshot.review_cards, 'lookup never creates study progress');
    assert.deepEqual((await backup.createBackup(db)).settings, snapshot.settings);

    native.prepare('UPDATE words SET display_text = ? WHERE id = 1001').run('レジバッグ');
    assert.equal((await data.searchWords(db, 'ﾚｼﾞﾊﾞｯｸﾞ')).words[0].id, 1001);
    native.prepare('UPDATE words SET display_text = ? WHERE id = 1001').run('literal%_\\needle');
    assert.deepEqual((await data.searchWords(db, '%_\\')).words.map((word) => word.id), [1001], 'SQL wildcard characters are searched literally');

    const fixtureNow = new Date(2026, 11, 18, 12);
    const dayStart = new Date(2026, 11, 18);
    const yesterday = new Date(2026, 11, 17, 12);
    const nextDay = new Date(2026, 11, 19);
    const save = async (id, date) => {
      const card = await fsrs.reviewCard(await fsrs.newCard(id, date), 4, date);
      await data.saveReviewCard(db, id, card, date);
      return card;
    };
    await save(1001, dayStart);
    await save(1002, yesterday);
    await data.saveReviewCard(db, 1002, await fsrs.reviewCard(await data.getReviewCard(db, 1002), 3, fixtureNow), fixtureNow);
    await data.setArchived(db, 1003, true, await save(1003, dayStart));
    await save(1004, nextDay);
    await save(1005, yesterday);
    await data.setArchived(db, 1006, true, await fsrs.newCard(1006, fixtureNow));
    assert.deepEqual(await data.getHomeStats(db, fixtureNow), {
      total: 1659, learned: 4, archived: 2, newToday: 2, studiedToday: 3, dailyGoal: 3, remainingToday: 1,
    });
    const futureStats = await data.getHomeStats(db, nextDay);
    assert.equal(futureStats.newToday, 1, 'midnight belongs to the next local day');
    assert.equal(futureStats.studiedToday, 1);
    assert.equal((await data.searchWords(db, '', { status: 'learned' })).total, 4);
    assert.equal((await data.searchWords(db, '', { status: 'archived' })).total, 2);
    assert.equal((await data.searchWords(db, '', { status: 'new' })).total, 1653);
    await data.setSetting(db, 'daily_new_limit', '0');
    assert.equal((await data.getHomeStats(db, fixtureNow)).remainingToday, 0);
    await data.setSetting(db, 'daily_new_limit', 'unlimited');
    assert.equal((await data.getHomeStats(db, fixtureNow)).dailyGoal, null);
    assert.equal((await data.getHomeStats(db, fixtureNow)).remainingToday, null);
    await data.setSetting(db, 'daily_new_limit', '0');

    const setDue = native.prepare('UPDATE review_cards SET due = ? WHERE word_id = ?');
    setDue.run(fixtureNow.getTime(), 1001);
    setDue.run(fixtureNow.getTime() + 60 * 60_000, 1002);
    setDue.run(fixtureNow.getTime() + 10 * 60_000, 1003); // Archived, excluded.
    setDue.run(fixtureNow.getTime() + 120 * 60_000, 1004);
    setDue.run(fixtureNow.getTime() + 30 * 60_000, 1005);
    native.prepare("UPDATE words SET scene_tag = 'clinic' WHERE id = 1004").run();
    assert.deepEqual((await data.getEarlyReviewQueue(db, undefined, fixtureNow)).map((word) => word.id), [1005, 1002, 1004]);
    assert.deepEqual((await data.getEarlyReviewQueue(db, 'clinic', fixtureNow)).map((word) => word.id), [1004]);
    assert.equal((await data.getEarlyReviewQueue(db, 'katakana', fixtureNow)).length, 0);
    assert.deepEqual((await data.getStudyQueue(db, undefined, fixtureNow)).map((word) => word.id), [1001], 'normal review still includes only due cards with a zero new-word target');
    const availability = await data.getStudyAvailability(db, undefined, fixtureNow);
    assert.equal(availability.earlyReviewWords, 3);
    assert.equal(availability.nextReviewAt, fixtureNow.getTime() + 30 * 60_000);

    const beforeEarly = await data.getReviewCard(db, 1005);
    const oldFirstStudy = native.prepare('SELECT first_studied_at FROM review_cards WHERE word_id = 1005').get().first_studied_at;
    assert.equal((await fsrs.previewRatings(beforeEarly, fixtureNow)).length, 4, 'FSRS supports rating a card before its due time');
    const afterEarly = await fsrs.reviewCard(beforeEarly, 3, fixtureNow);
    await data.saveReviewCard(db, 1005, afterEarly, fixtureNow);
    assert.equal(afterEarly.reps, beforeEarly.reps + 1);
    assert.equal(afterEarly.lastReviewAt.getTime(), fixtureNow.getTime());
    assert.notEqual(afterEarly.dueAt.getTime(), beforeEarly.dueAt.getTime());
    assert.equal(native.prepare('SELECT first_studied_at FROM review_cards WHERE word_id = 1005').get().first_studied_at, oldFirstStudy);
    const afterStats = await data.getHomeStats(db, fixtureNow);
    assert.equal(afterStats.newToday, 2, 'early review does not consume the daily new-word target');
    assert.equal(afterStats.studiedToday, 4, 'repeat ratings of one word count once per day');

    for (const { id } of native.prepare('SELECT id FROM words WHERE id > 1006 ORDER BY id LIMIT 25').all()) {
      await save(id, yesterday);
      setDue.run(fixtureNow.getTime() + 180 * 60_000 + id, id);
    }
    const earlyBatch = await data.getEarlyReviewQueue(db, undefined, fixtureNow);
    assert.equal(earlyBatch.length, 20);
    const dueTimes = earlyBatch.map((word) => native.prepare('SELECT due FROM review_cards WHERE word_id = ?').get(word.id).due);
    assert.deepEqual(dueTimes, [...dueTimes].sort((a, b) => a - b));
    const earlyBackup = await backup.createBackup(db);
    await backup.restoreBackup(db, await backup.parseBackup(JSON.stringify(earlyBackup), db));
    assert.deepEqual((await backup.createBackup(db)).review_cards, earlyBackup.review_cards);
    assert.deepEqual(await data.getHomeStats(db, fixtureNow), { ...afterStats, learned: afterStats.learned + 25 });

    native.prepare('UPDATE review_cards SET due = ?').run(fixtureNow.getTime());
    assert.equal((await data.getEarlyReviewQueue(db, undefined, fixtureNow)).length, 0);
    native.exec('DELETE FROM review_cards; DELETE FROM words;');
    assert.deepEqual(await data.searchWords(db, ''), { words: [], total: 0 });
    assert.deepEqual(await data.getHomeStats(db, fixtureNow), { total: 0, learned: 0, archived: 0, newToday: 0, studiedToday: 0, dailyGoal: 0, remainingToday: 0 });
    assert.equal((await data.getStudyAvailability(db, undefined, fixtureNow)).earlyReviewWords, 0);
  }
  console.log('Search, kana normalization, pagination, local-day stats, early FSRS review and backup checks passed.');
};
