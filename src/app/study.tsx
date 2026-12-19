import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Grade } from 'ts-fsrs';

import { getReviewCard, getSettings, getStudyAvailability, getStudyQueue, saveReviewCard, setArchived, type StudyAvailability } from '@/db';
import { useDatabase } from '@/db/context';
import { newCard, previewRatings, reviewCard } from '@/fsrs';
import { SCENES, type CardMode, type RegisterType, type ReviewCard, type SceneTag, type Word } from '@/types';
import { speakJapanese } from '@/utils/speech';

type QueueItem = { word: Word; availableAt: number };
type Preview = Awaited<ReturnType<typeof previewRatings>>;
const badgeColors: Record<RegisterType, { backgroundColor: string; color: string }> = {
  '口语': { backgroundColor: '#E7F2EC', color: '#2D6A4F' },
  '店员礼貌': { backgroundColor: '#FDF1DE', color: '#9C6214' },
  '看板书面': { backgroundColor: '#F7E8E6', color: '#9A3B33' },
  '待校对': { backgroundColor: '#EFEDF5', color: '#605578' },
};

export default function StudyScreen() {
  const db = useDatabase();
  const { scene, extra } = useLocalSearchParams<{ scene?: string; extra?: string }>();
  const selectedScene = SCENES.find((item) => item.tag === scene)?.tag as SceneTag | undefined;
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);
  const [currentCard, setCurrentCard] = useState<ReviewCard | null>(null);
  const [preview, setPreview] = useState<Preview>([]);
  const [flipped, setFlipped] = useState(false);
  const [mode, setMode] = useState<CardMode>('word');
  const [hideKana, setHideKana] = useState(true);
  const [hideDefault, setHideDefault] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [skipped, setSkipped] = useState<QueueItem | null>(null);
  const [completed, setCompleted] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState<StudyAvailability | null>(null);
  const lock = useRef(false);
  const current = queue.find((item) => item.availableAt <= now);
  const currentId = current?.word.id;

  useEffect(() => {
    let active = true;
    Promise.all([getStudyQueue(db, selectedScene, new Date(), extra === 'true'), getSettings(db)]).then(([words, settings]) => {
      if (!active) return;
      setAvailability(null);
      setQueue(words.map((word) => ({ word, availableAt: 0 })));
      setMode(settings.default_card_mode === 'context' ? 'context' : 'word');
      setHideDefault(settings.hide_kana_default !== 'false');
      setHideKana(settings.hide_kana_default !== 'false');
      setAutoSpeak(settings.auto_speak === 'true');
      setNow(Date.now());
      setLoaded(true);
    }).catch((reason: unknown) => { if (active) { setError(String(reason)); setLoaded(true); } });
    return () => { active = false; };
  }, [db, selectedScene, extra]);

  useEffect(() => {
    if (!loaded || queue.length || availability !== null) return;
    let active = true;
    getStudyAvailability(db, selectedScene).then((value) => {
      if (active) setAvailability(value);
    }).catch((reason: unknown) => { if (active) setError(String(reason)); });
    return () => { active = false; };
  }, [db, loaded, queue.length, selectedScene, availability]);

  useEffect(() => {
    if (!loaded || !queue.length) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [loaded, queue.length]);

  useEffect(() => {
    let active = true;
    if (currentId === undefined) return;
    (async () => {
      const timestamp = new Date();
      const card = (await getReviewCard(db, currentId)) ?? await newCard(currentId, timestamp);
      const intervals = await previewRatings(card, timestamp);
      if (active) { setCurrentCard(card); setPreview(intervals); setFlipped(false); setHideKana(hideDefault); }
    })().catch((reason: unknown) => { if (active) setError(String(reason)); });
    return () => { active = false; };
  }, [currentId, db, hideDefault]);

  useEffect(() => {
    if (autoSpeak && current) {
      speakJapanese(current.word.reading).catch((reason: unknown) => setError(String(reason)));
    }
  }, [autoSpeak, currentId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function action(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    try { await fn(); } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { lock.current = false; setBusy(false); }
  }

  function continueLearning() {
    action(async () => {
      const words = await getStudyQueue(db, selectedScene, new Date(), true);
      setAvailability(null);
      setCurrentCard(null); setPreview([]); setFlipped(false); setSkipped(null);
      setQueue(words.map((word) => ({ word, availableAt: 0 })));
      setNow(Date.now());
      if (!words.length) setAvailability(await getStudyAvailability(db, selectedScene));
    });
  }

  function rate(grade: Grade) {
    if (!current || !currentCard) return;
    action(async () => {
      const timestamp = new Date();
      const updated = await reviewCard(currentCard, grade, timestamp);
      await saveReviewCard(db, current.word.id, updated, timestamp);
      setAvailability(null);
      setCurrentCard(null); setPreview([]); setFlipped(false);
      setCompleted((previous) => new Set(previous).add(current.word.id));
      setSkipped(null);
      const revisit = updated.dueAt.getTime() - timestamp.getTime() <= 20 * 60_000;
      setQueue((items) => {
        const rest = items.filter((item) => item.word.id !== current.word.id);
        return revisit ? [...rest, { word: current.word, availableAt: updated.dueAt.getTime() }] : rest;
      });
      setNow(Date.now());
    });
  }

  function skip() {
    if (!current || !currentCard) return;
    action(async () => {
      await setArchived(db, current.word.id, true, currentCard);
      setAvailability(null);
      setCurrentCard(null); setPreview([]); setFlipped(false);
      setSkipped(current);
      setQueue((items) => items.filter((item) => item.word.id !== current.word.id));
    });
  }

  function undo() {
    if (!skipped) return;
    action(async () => {
      const card = await getReviewCard(db, skipped.word.id);
      if (!card) throw new Error('无法找到跳过的词');
      await setArchived(db, skipped.word.id, false, card);
      setAvailability(null);
      setQueue((items) => [...items, { ...skipped, availableAt: 0 }]);
      setSkipped(null); setNow(Date.now());
    });
  }

  const word = current?.word;
  const term = word ? word.display_text ?? word.kanji ?? word.reading : '';
  const hasExample = Boolean(word?.example_sentence);
  const match = word && hasExample ? (word.example_sentence.includes(term) ? term : word.example_sentence.includes(word.reading) ? word.reading : null) : null;
  const waiting = queue.length > 0 && !current;
  const seconds = waiting ? Math.max(1, Math.ceil((Math.min(...queue.map((item) => item.availableAt)) - now) / 1000)) : 0;
  const speak = (text: string) => { speakJapanese(text).catch((reason: unknown) => setError(String(reason))); };

  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.replace('/')}><Text style={styles.link}>‹ 返回首页</Text></Pressable>
        <Text style={styles.muted}>剩余 {queue.length} 词</Text>
      </View>
      {error ? <Text style={styles.error}>操作失败：{error}</Text> : null}
      {skipped ? <View style={styles.notice}><Text style={styles.muted}>已跳过「{skipped.word.display_text ?? skipped.word.kanji ?? skipped.word.reading}」</Text><Pressable disabled={busy} onPress={undo}><Text style={styles.link}>撤销</Text></Pressable></View> : null}
      {!loaded ? <Text style={styles.muted}>正在准备词卡…</Text> : waiting ? <View style={styles.card}><Text style={styles.heading}>稍等一下</Text><Text style={styles.body}>还有 {queue.length} 个词需要巩固，约 {Math.ceil(seconds / 60)} 分钟后继续。</Text><Text style={styles.muted}>页面会在到期时自动显示词卡。</Text></View> : !word ? <View style={styles.card}>
        <Text style={styles.heading}>本轮已结束</Text>
        <Text style={styles.body}>本次完成 {completed.size} 个词</Text>
        {availability ? <>
          <Text style={styles.muted}>{availability.newWords > 0 ? availability.remainingToday === 0 ? '今日新词目标已完成，仍可继续加学。' : '还可以继续学习下一批新词。' : '当前场景没有未学新词了，可回首页切换其他场景。'}</Text>
          {availability.nextReviewAt !== null ? <Text style={styles.muted}>下次复习：{new Date(availability.nextReviewAt).toLocaleString()}</Text> : null}
          {availability.newWords > 0 ? <Pressable disabled={busy} style={[styles.primary, busy && styles.disabled]} onPress={continueLearning}><Text style={styles.primaryText}>{busy ? '正在准备…' : '再学 20 个新词'}</Text></Pressable> : null}
        </> : <Text style={styles.muted}>正在检查可继续学习的词…</Text>}
        <Pressable onPress={() => router.push('/settings')}><Text style={styles.link}>调整每日目标 / 开启不限量</Text></Pressable>
        <Pressable onPress={() => router.replace('/')}><Text style={styles.link}>返回首页</Text></Pressable>
      </View> : <>
        <View style={styles.header}>
          <Text style={styles.muted}>{SCENES.find((item) => item.tag === word.scene_tag)?.label}</Text>
          <Text style={[styles.badge, badgeColors[word.is_candidate ? '待校对' : word.register]]}>{word.is_candidate ? '候选待校对' : word.register}</Text>
        </View>
        <View style={styles.modeRow}>
          <Pressable style={[styles.mode, mode === 'word' && styles.selected]} onPress={() => setMode('word')}><Text style={styles.modeText}>单词模式</Text></Pressable>
          <Pressable style={[styles.mode, mode === 'context' && styles.selected]} onPress={() => setMode('context')}><Text style={styles.modeText}>场景短语</Text></Pressable>
        </View>
        <View style={styles.card}>
          <Pressable onPress={() => setFlipped(!flipped)} accessibilityRole="button" accessibilityLabel={flipped ? '翻回正面' : '翻面查看释义'}>
            {!flipped ? <>
              {mode === 'word' ? <><Text style={styles.term}>{term}</Text>{!hideKana && term !== word.reading ? <Text style={styles.reading}>{word.reading}</Text> : null}</> : <>
                <Text style={styles.context}>{match ? word.example_sentence.replace(match, '（　　）') : word.context_hint}</Text>
                {hasExample && !match ? <Text style={styles.body}>{word.example_sentence}</Text> : null}
              </>}
              <Text style={styles.hint}>{mode === 'context' && !hasExample ? '例句待补充，点击翻面查看词义' : mode === 'context' && !match ? '回忆目标表达，点击翻面查看' : '点击卡片翻面'}</Text>
            </> : <>
              <Text style={styles.term}>{term}</Text>
              {term !== word.reading ? <Text style={styles.reading}>{word.reading}</Text> : null}
              <Text style={styles.muted}>{word.pitch_accent !== null ? `[${word.pitch_accent}]  ` : ''}{word.pos}{word.jlpt_level ? `  ·  ${word.jlpt_level}` : ''}</Text>
              <Text style={styles.meaning}>{word.meaning_zh}</Text><Text style={styles.body}>{word.context_hint}</Text>
              <View style={styles.divider} />
              {hasExample ? <>
                <Text style={styles.body}>{word.example_sentence}</Text>
                <Text style={styles.muted}>{word.example_reading || '例句假名读音待补充'}</Text>
                {word.example_meaning_zh ? <Text style={styles.muted}>{word.example_meaning_zh}</Text> : null}
                {word.example_source ? <View style={styles.sourceBox}>
                  <Text style={styles.sourceTitle}>例句来源 · Tatoeba（CC BY 2.0 FR）</Text>
                  <Text style={styles.sourceText}>日文：{word.example_source.japanese_author} · {word.example_source.japanese_url}</Text>
                  <Text style={styles.sourceText}>译文：{word.example_source.translation_author} · {word.example_source.translation_url}</Text>
                  {word.example_source.transcription_reviewer ? <Text style={styles.sourceText}>读音校对：{word.example_source.transcription_reviewer}</Text> : null}
                </View> : null}
              </> : <Text style={styles.muted}>生活例句与读音待补充；这条候选词的释义和场景也需要校对。</Text>}
              <Text style={styles.hint}>点击卡片返回正面</Text>
            </>}
          </Pressable>
          <View style={styles.actions}>
            {!flipped && mode === 'word' && term !== word.reading ? <Pressable onPress={() => setHideKana(!hideKana)}><Text style={styles.link}>{hideKana ? '显示假名' : '隐藏假名'}</Text></Pressable> : null}
            <Pressable onPress={() => speak(flipped && hasExample ? word.example_reading || word.example_sentence : word.reading)}><Text style={styles.link}>{flipped && hasExample ? '播放例句' : flipped ? '播放词头' : '播放发音'} ♪</Text></Pressable>
          </View>
        </View>
        {!flipped ? <Pressable disabled={busy || !currentCard} onPress={skip} style={styles.skip}><Text style={styles.muted}>太熟了，先跳过</Text></Pressable> : <View style={styles.ratings}>
          {preview.map((item, index) => <View key={item.grade} style={styles.ratingColumn}><Text style={styles.interval}>{item.interval}</Text><Pressable disabled={busy || !currentCard} onPress={() => rate(item.grade)} style={[styles.rating, { backgroundColor: ['#9A4F45', '#A77435', '#2C6172', '#3F7657'][index] }, busy && styles.disabled]}><Text style={styles.primaryText}>{item.label}</Text></Pressable></View>)}
        </View>}
      </>}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F6F2' }, content: { padding: 22, gap: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { color: '#2C4A6E', fontSize: 15, fontWeight: '600' }, muted: { color: '#646B66', fontSize: 14, lineHeight: 22 },
  badge: { overflow: 'hidden', borderRadius: 12, paddingHorizontal: 11, paddingVertical: 5, fontWeight: '700', fontSize: 13 },
  modeRow: { flexDirection: 'row', backgroundColor: '#EAE9E4', borderRadius: 12, padding: 4, gap: 4 },
  mode: { flex: 1, padding: 10, alignItems: 'center', borderRadius: 9 }, selected: { backgroundColor: '#FFFFFF' }, modeText: { color: '#2C4A6E', fontWeight: '600' },
  card: { backgroundColor: '#FFFFFF', borderColor: '#E6E2D8', borderWidth: 1, borderRadius: 20, padding: 24, gap: 18, minHeight: 200, justifyContent: 'center' },
  term: { color: '#1F2421', fontSize: 34, fontWeight: '700', marginBottom: 8 }, reading: { color: '#646B66', fontSize: 18, marginBottom: 8 },
  context: { color: '#1F2421', fontSize: 23, lineHeight: 36, fontWeight: '600' }, heading: { color: '#2C4A6E', fontSize: 23, fontWeight: '700' },
  meaning: { color: '#1F2421', fontSize: 22, fontWeight: '700', marginVertical: 14 }, body: { color: '#1F2421', fontSize: 16, lineHeight: 25, marginTop: 8 },
  hint: { color: '#969B96', fontSize: 13, marginTop: 20 }, divider: { height: 1, backgroundColor: '#E6E2D8', marginTop: 18 },
  actions: { flexDirection: 'row', gap: 24, flexWrap: 'wrap' }, skip: { alignSelf: 'flex-end', padding: 8 },
  ratings: { flexDirection: 'row', gap: 7 }, ratingColumn: { flex: 1, alignItems: 'stretch', gap: 6 }, interval: { textAlign: 'center', color: '#646B66', fontSize: 13 },
  rating: { paddingVertical: 14, alignItems: 'center', borderRadius: 12 }, primary: { backgroundColor: '#2C4A6E', padding: 15, alignItems: 'center', borderRadius: 12 },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 }, disabled: { opacity: 0.5 },
  notice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#E7F2EC', borderRadius: 12, padding: 12, gap: 8 }, error: { color: '#9A3B33' },
  sourceBox: { backgroundColor: '#F7F6F2', borderRadius: 10, padding: 11, gap: 5, marginTop: 8 },
  sourceTitle: { color: '#646B66', fontSize: 12, fontWeight: '700' }, sourceText: { color: '#646B66', fontSize: 11, lineHeight: 16 },
});
