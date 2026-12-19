import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { contentWidth, palette } from '@/constants/app-theme';
import { getHomeStats, getSceneCounts, getStudyAvailability, type HomeStats, type SceneCount, type StudyAvailability } from '@/db';
import { useDatabase } from '@/db/context';
import { SCENES, type SceneTag } from '@/types';

export default function HomeScreen() {
  const db = useDatabase();
  const [counts, setCounts] = useState<SceneCount[]>([]);
  const [stats, setStats] = useState<HomeStats | null>(null);
  const [availability, setAvailability] = useState<StudyAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const refreshRef = useRef<() => void>(() => {});

  useFocusEffect(useCallback(() => {
    let active = true;
    let running = false;
    const load = async () => {
      if (running) return;
      running = true;
      try {
        const now = new Date();
        const [rows, summary, available] = await Promise.all([getSceneCounts(db, now), getHomeStats(db, now), getStudyAvailability(db, undefined, now)]);
        if (active) { setCounts(rows); setStats(summary); setAvailability(available); setError(null); }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : String(reason));
      } finally {
        running = false;
        if (active) setRefreshing(false);
      }
    };
    refreshRef.current = () => { void load(); };
    void load();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void load(); }, 60_000);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void load(); });
    return () => { active = false; refreshRef.current = () => {}; clearInterval(timer); subscription.remove(); };
  }, [db]));

  const refresh = () => { setRefreshing(true); refreshRef.current(); };
  const due = counts.reduce((sum, item) => sum + item.due, 0);
  const newWords = counts.reduce((sum, item) => sum + item.new_words, 0);
  const availableNew = stats ? Math.min(newWords, stats.remainingToday ?? 20) : 0;
  const start = (scene?: SceneTag) => router.push(scene ? { pathname: '/study', params: { scene } } : '/study');
  const goalProgress = stats?.dailyGoal ? Math.min(1, stats.newToday / stats.dailyGoal) : 0;

  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.primary} />}>
      <View style={styles.header}>
        <View style={styles.brand}><View style={styles.brandMark}><Text style={styles.brandText}>日</Text></View><View style={styles.brandCopy}><Text accessibilityRole="header" style={styles.title}>我日</Text><Text style={styles.muted}>每天一点，找回熟悉的日语</Text></View></View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}><Text style={styles.link}>设置</Text></Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="搜索词库，支持日文、假名和中文" onPress={() => router.push('/search')} style={({ pressed }) => [styles.search, pressed && styles.pressed]}>
        <View><Text style={styles.searchTitle}>搜索词库</Text><Text style={styles.muted}>日文、假名或中文释义</Text></View><Text style={styles.arrow}>›</Text>
      </Pressable>
      {error ? <View accessibilityRole="alert" style={styles.errorBox}><Text style={styles.error}>加载失败：{error}</Text><AppButton label="重试" variant="secondary" onPress={refresh} /></View> : null}
      {!stats && !error ? <ActivityIndicator accessibilityLabel="正在加载学习统计" color={palette.primary} /> : null}
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>今日学习</Text>
        <View style={styles.heroNumbers}>
          <View style={styles.heroStat}><Text style={styles.heroNumber}>{stats ? due : '—'}</Text><Text style={styles.heroMuted}>到期复习</Text></View>
          <View style={styles.heroDivider} />
          <View style={styles.heroStat}><Text style={styles.heroNumber}>{stats ? availableNew : '—'}</Text><Text style={styles.heroMuted}>{stats?.remainingToday === null ? '本批新词 · 不限量' : '今日可学新词'}</Text></View>
        </View>
        <AppButton label={due > 0 ? '开始学习 · 优先复习' : availableNew > 0 ? '开始学习新词' : '查看本轮学习'} disabled={!stats} onPress={() => start()} style={styles.heroButton} />
        {stats && availableNew === 0 && newWords > 0 ? <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/study', params: { extra: 'true' } })} style={styles.heroExtra}><Text style={styles.heroExtraText}>继续加学 20 个新词 ›</Text></Pressable> : null}
      </View>
      {stats ? <>
        <View style={styles.sectionHeader}><Text accessibilityRole="header" style={styles.section}>学习足迹</Text><Text style={styles.muted}>词库共 {stats.total.toLocaleString()} 词</Text></View>
        <View style={styles.statsGrid}>
          {[
            { label: '今日新学', value: stats.newToday, note: '首次完成评分' },
            { label: '今日学过', value: stats.studiedToday, note: '含新学，每词计一次' },
            { label: '累计在学', value: stats.learned, note: '持续积累的词汇' },
            { label: '已跳过', value: stats.archived, note: '可在设置中恢复' },
          ].map((item) => <View key={item.label} style={styles.statTile}><Text style={styles.muted}>{item.label}</Text><Text style={styles.statNumber}>{item.value.toLocaleString()}</Text><Text style={styles.caption}>{item.note}</Text></View>)}
        </View>
        <View style={styles.goal}>
          <View style={styles.sectionHeader}><Text style={styles.cardTitle}>今日新词目标</Text><Text style={styles.link}>{stats.dailyGoal === null ? `已学 ${stats.newToday} · 不限量` : `${stats.newToday} / ${stats.dailyGoal}`}</Text></View>
          {stats.dailyGoal !== null && stats.dailyGoal > 0 ? <View accessibilityRole="progressbar" accessibilityLabel="今日新词目标进度" accessibilityValue={{ min: 0, max: stats.dailyGoal, now: Math.min(stats.newToday, stats.dailyGoal) }} style={styles.track}><View style={[styles.fill, { width: `${goalProgress * 100}%` }]} /></View> : null}
          <Text style={styles.muted}>{stats.dailyGoal === null ? '按自己的节奏，每批学习 20 个新词。' : stats.dailyGoal === 0 ? '当前以复习为主，也可随时手动加学新词。' : stats.newToday >= stats.dailyGoal ? '今日目标已完成，想学更多可以继续加学。' : `再学 ${stats.remainingToday} 个新词，完成今日目标。`}</Text>
        </View>
      </> : null}
      {availability && availability.earlyReviewWords > 0 ? <View style={styles.earlyCard}>
        <View style={styles.sectionHeader}><Text style={styles.cardTitle}>趁有空，提前巩固</Text><Text style={styles.earlyBadge}>{availability.earlyReviewWords} 词可复习</Text></View>
        <Text style={styles.muted}>{availability.nextReviewAt ? `下次到期：${new Date(availability.nextReviewAt).toLocaleString()}` : '已学词还未到期'}</Text>
        <Text style={styles.muted}>每次选取最近到期的 20 个已学词，评分会更新复习计划。</Text>
        <AppButton label="提前复习" variant="secondary" onPress={() => router.push({ pathname: '/study', params: { early: 'true' } })} />
      </View> : null}
      <View style={styles.sectionHeader}><Text accessibilityRole="header" style={styles.section}>生活场景</Text><Text style={styles.muted}>在熟悉的情境里记住</Text></View>
      {SCENES.map((scene, index) => {
        const count = counts.find((item) => item.scene_tag === scene.tag);
        if (!count?.total) return null;
        return <Pressable key={scene.tag} accessibilityRole="button" accessibilityLabel={`${scene.label}，待复习 ${count.due} 词，新词 ${count.new_words} 词`} style={({ pressed }) => [styles.sceneCard, pressed && styles.pressed]} onPress={() => start(scene.tag)}>
          <View style={styles.sceneTop}>
            <View style={styles.sceneIndex}><Text style={styles.sceneIndexText}>{String(index + 1).padStart(2, '0')}</Text></View>
            <View style={styles.sceneInfo}><Text style={styles.cardTitle}>{scene.label}</Text><Text style={styles.caption}>已学 {count.learned} / {count.total}　·　跳过 {count.archived}</Text></View>
            <Text style={styles.arrow}>›</Text>
          </View>
          <View style={styles.sceneBottom}><Text style={[styles.caption, count.due > 0 && styles.dueText]}>待复习 {count.due}　·　新词 {count.new_words}</Text><View style={styles.sceneTrack}><View style={[styles.fill, { width: `${count.learned / count.total * 100}%` }]} /></View></View>
        </Pressable>;
      })}
      <Text style={styles.footnote}>带“候选待校对”标记的词条尚未人工核验。</Text>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { width: '100%', maxWidth: contentWidth, alignSelf: 'center', padding: 20, gap: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }, brandCopy: { flex: 1 },
  brandMark: { width: 44, height: 48, borderRadius: 13, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center' },
  brandText: { color: palette.surface, fontSize: 26, fontWeight: '700' }, title: { color: palette.ink, fontSize: 27, fontWeight: '700' },
  muted: { color: palette.muted, fontSize: 13, lineHeight: 21, flexShrink: 1 }, caption: { color: palette.muted, fontSize: 12, lineHeight: 20 },
  link: { color: palette.primary, fontSize: 15, fontWeight: '600', flexShrink: 1 }, headerButton: { minHeight: 44, justifyContent: 'center', paddingLeft: 8 },
  search: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: palette.surface, paddingVertical: 13, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1, borderColor: palette.border },
  searchTitle: { color: palette.primary, fontSize: 16, fontWeight: '600', marginBottom: 2 }, arrow: { color: palette.primary, fontSize: 26 },
  hero: { backgroundColor: palette.primary, borderRadius: 24, padding: 22, gap: 18 }, heroLabel: { color: '#DFE8F3', fontSize: 16, fontWeight: '600' },
  heroNumbers: { flexDirection: 'row', alignItems: 'center', gap: 22 }, heroStat: { flex: 1, gap: 4 },
  heroNumber: { fontSize: 40, fontWeight: '700', color: palette.surface, fontVariant: ['tabular-nums'] }, heroMuted: { color: '#DFE8F3', fontSize: 14 },
  heroDivider: { width: 1, height: 48, backgroundColor: '#617B98' }, heroButton: { backgroundColor: '#42658C', borderWidth: 1, borderColor: '#829BB7' },
  heroExtra: { minHeight: 44, alignItems: 'center', justifyContent: 'center' }, heroExtraText: { color: palette.surface, fontWeight: '600', fontSize: 15 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  section: { color: palette.ink, fontSize: 20, fontWeight: '700', marginTop: 4 }, statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statTile: { flexGrow: 1, flexBasis: '45%', backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 16, gap: 4 },
  statNumber: { color: palette.ink, fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  goal: { backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 18, gap: 12 },
  track: { height: 6, borderRadius: 3, backgroundColor: '#E8ECE7', overflow: 'hidden' }, fill: { height: '100%', borderRadius: 3, backgroundColor: palette.green },
  earlyCard: { backgroundColor: '#EFF3F7', borderWidth: 1, borderColor: '#D7E1ED', borderRadius: 18, padding: 18, gap: 12 },
  earlyBadge: { color: palette.primary, fontSize: 12, fontWeight: '600' }, cardTitle: { color: palette.ink, fontSize: 16, fontWeight: '600', flexShrink: 1 },
  sceneCard: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 18, padding: 16, gap: 13 },
  sceneTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sceneIndex: { width: 36, height: 40, borderRadius: 10, backgroundColor: palette.primarySoft, justifyContent: 'center', alignItems: 'center' },
  sceneIndexText: { fontSize: 13, color: palette.primary, fontWeight: '700' }, sceneInfo: { flex: 1, gap: 4 },
  sceneBottom: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }, sceneTrack: { height: 4, backgroundColor: '#E8ECE7', borderRadius: 2, flex: 1, minWidth: 50, overflow: 'hidden' },
  dueText: { color: palette.amber, fontWeight: '600' }, footnote: { color: palette.muted, fontSize: 12, lineHeight: 20, textAlign: 'center', marginTop: 4 },
  errorBox: { gap: 12 }, error: { color: palette.error, fontSize: 14, lineHeight: 22 }, pressed: { opacity: 0.6 },
});
