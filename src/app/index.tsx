import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getRemainingNewCount, getSceneCounts, type SceneCount } from '@/db';
import { useDatabase } from '@/db/context';
import { SCENES, type SceneTag } from '@/types';

export default function HomeScreen() {
  const db = useDatabase();
  const [counts, setCounts] = useState<SceneCount[]>([]);
  const [remaining, setRemaining] = useState<number | null>(0);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([getSceneCounts(db), getRemainingNewCount(db)]).then(([rows, limit]) => {
      if (active) { setCounts(rows); setRemaining(limit); setError(null); }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : String(reason));
    });
    return () => { active = false; };
  }, [db]));

  const start = (scene?: SceneTag) => router.push(scene ? { pathname: '/study', params: { scene } } : '/study');
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View><Text style={styles.title}>我日</Text><Text style={styles.muted}>每天一点，找回熟悉的日语</Text></View>
          <Pressable onPress={() => router.push('/settings')}><Text style={styles.link}>设置</Text></Pressable>
        </View>
        {error ? <Text style={styles.error}>加载失败：{error}</Text> : null}
        <View style={styles.summary}>
          <Text style={styles.label}>今日学习</Text>
          <Text style={styles.muted}>词库已扩充；带“候选待校对”标记的词条尚未人工核验。</Text>
          <View style={styles.row}>
            <View><Text style={styles.number}>{counts.reduce((n, item) => n + item.due, 0)}</Text><Text style={styles.muted}>待复习</Text></View>
            <View><Text style={styles.number}>{remaining ?? '不限量'}</Text><Text style={styles.muted}>今日可学新词</Text></View>
          </View>
          <Pressable style={styles.primary} onPress={() => start()}><Text style={styles.primaryText}>全部场景混合开始</Text></Pressable>
          {remaining === 0 && counts.some((item) => item.new_words > 0) ? <Pressable onPress={() => router.push({ pathname: '/study', params: { extra: 'true' } })}><Text style={styles.link}>继续加学 20 个新词 ›</Text></Pressable> : null}
        </View>
        <Text style={styles.section}>生活场景</Text>
        {SCENES.map((scene) => {
          const count = counts.find((item) => item.scene_tag === scene.tag);
          if (!count?.total) return null;
          return <Pressable key={scene.tag} style={styles.card} onPress={() => start(scene.tag)}>
            <View style={styles.row}><Text style={styles.cardTitle}>{scene.label}</Text><Text style={styles.link}>›</Text></View>
            <Text style={styles.muted}>待复习 {count.due}　·　新词 {count.new_words}　·　已学 {count.learned}　·　跳过 {count.archived}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F6F2' }, content: { padding: 22, gap: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  title: { color: '#1F2421', fontSize: 28, fontWeight: '700', marginBottom: 5 },
  muted: { color: '#646B66', fontSize: 14, lineHeight: 22 }, link: { color: '#2C4A6E', fontSize: 18, fontWeight: '600' },
  summary: { backgroundColor: '#FFFFFF', borderColor: '#E6E2D8', borderWidth: 1, borderRadius: 20, padding: 20, gap: 16 },
  label: { color: '#2C4A6E', fontWeight: '700', fontSize: 17 }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  number: { color: '#1F2421', fontSize: 30, fontWeight: '700' },
  primary: { backgroundColor: '#2C4A6E', padding: 16, alignItems: 'center', borderRadius: 14 }, primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  section: { color: '#1F2421', fontSize: 20, fontWeight: '700', marginTop: 4 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E2D8', borderRadius: 18, padding: 18, gap: 9 },
  cardTitle: { color: '#1F2421', fontSize: 18, fontWeight: '700' }, error: { color: '#9A3B33' },
});
