import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getFirstWord, getSceneCounts, type SceneCount } from '@/db';
import { useDatabase } from '@/db/context';
import { newCard, previewRatings } from '@/fsrs';
import { SCENES, type Word } from '@/types';

type Preview = Awaited<ReturnType<typeof previewRatings>>;

export default function HomeScreen() {
  const db = useDatabase();
  const [counts, setCounts] = useState<SceneCount[]>([]);
  const [word, setWord] = useState<Word | null>(null);
  const [preview, setPreview] = useState<Preview>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const [sceneCounts, firstWord] = await Promise.all([getSceneCounts(db), getFirstWord(db)]);
      if (!firstWord) throw new Error('词库中没有词条');
      const now = new Date();
      const intervals = await previewRatings(await newCard(firstWord.id, now), now);
      if (active) { setCounts(sceneCounts); setWord(firstWord); setPreview(intervals); }
    }
    load().catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : String(reason));
    });
    return () => { active = false; };
  }, [db]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>日本生活词汇</Text>
        <Text style={styles.subtitle}>词库与复习间隔 · 基础功能预览</Text>
        {error ? <Text style={styles.error}>加载失败：{error}</Text> : null}
        <View style={styles.card}>
          <Text style={styles.heading}>生活场景词数</Text>
          {SCENES.filter((scene) => counts.some((item) => item.scene_tag === scene.tag)).map((scene) => (
            <View key={scene.tag} style={styles.row}>
              <Text style={styles.text}>{scene.label}</Text>
              <Text style={styles.text}>{counts.find((item) => item.scene_tag === scene.tag)?.total} 词</Text>
            </View>
          ))}
        </View>
        {word ? <View style={styles.card}>
          <Text style={styles.heading}>复习间隔预览</Text>
          <Text style={styles.text}>{word.display_text ?? word.kanji ?? word.reading} · {word.meaning_zh}</Text>
          {preview.map((item) => (
            <View key={item.grade} style={styles.row}>
              <Text style={styles.text}>{item.label}</Text><Text style={styles.text}>{item.interval}</Text>
            </View>
          ))}
        </View> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F6F2' },
  content: { padding: 24, gap: 16 },
  title: { color: '#1F2421', fontSize: 28, fontWeight: '700' },
  subtitle: { color: '#646B66', fontSize: 15 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E2D8', borderRadius: 18, padding: 20, gap: 12 },
  heading: { color: '#2C4A6E', fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  text: { color: '#1F2421', fontSize: 16 },
  error: { color: '#9A3B33' },
});
