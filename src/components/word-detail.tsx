import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ScreenHeader } from '@/components/screen-header';
import { contentWidth, palette } from '@/constants/app-theme';
import { getWordById } from '@/db';
import { useDatabase } from '@/db/context';
import { SCENES, type Word } from '@/types';
import { speakJapanese } from '@/utils/speech';

export function WordDetail({ id }: { id: string }) {
  const db = useDatabase();
  const [word, setWord] = useState<Word | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const wordId = Number(id);
    const request = /^\d+$/.test(id ?? '') && Number.isSafeInteger(wordId) && wordId > 0 ? getWordById(db, wordId) : Promise.resolve(null);
    request.then((value) => { if (active) setWord(value); })
      .catch((reason: unknown) => { if (active) setLoadError(reason instanceof Error ? reason.message : String(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [db, id, retry]);

  const speak = (text: string) => {
    setSpeechError(null);
    speakJapanese(text).catch((reason: unknown) => setSpeechError(reason instanceof Error ? reason.message : String(reason)));
  };
  const term = word?.display_text ?? word?.kanji ?? word?.reading;

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <ScreenHeader title="词条详情" />
    <Text style={styles.muted}>随时查阅，查词不会改变学习进度。</Text>
    {loading ? <ActivityIndicator accessibilityLabel="正在加载词条" color={palette.primary} /> : loadError ? <View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>加载失败：{loadError}</Text><AppButton label="重试" variant="secondary" onPress={() => { setLoading(true); setLoadError(null); setRetry((value) => value + 1); }} /></View> : !word ? <Text style={styles.muted}>没有找到这个词条，请返回搜索。</Text> : <>
      <View style={styles.tags}><Text style={styles.scene}>{SCENES.find((scene) => scene.tag === word.scene_tag)?.label}</Text><Text style={styles.badge}>{word.is_candidate ? '候选待校对' : word.register}</Text></View>
      <View style={styles.card}>
        <Text selectable style={styles.term}>{term}</Text>
        {term !== word.reading ? <Text selectable style={styles.reading}>{word.reading}</Text> : null}
        <Text style={styles.muted}>{word.pitch_accent !== null ? `[${word.pitch_accent}] · ` : ''}{word.pos}{word.jlpt_level ? ` · ${word.jlpt_level}` : ''}</Text>
        <Text selectable style={styles.meaning}>{word.meaning_zh}</Text>
        {word.context_hint ? <Text selectable style={styles.body}>{word.context_hint}</Text> : null}
        <AppButton label="播放词头发音 ♪" variant="secondary" onPress={() => speak(word.reading)} />
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>生活例句</Text>
        {word.example_sentence ? <>
          <Text selectable style={styles.sentence}>{word.example_sentence}</Text>
          <Text selectable style={styles.muted}>{word.example_reading || '例句假名读音待补充'}</Text>
          {word.example_meaning_zh ? <Text selectable style={styles.body}>{word.example_meaning_zh}</Text> : null}
          <AppButton label="播放例句 ♪" variant="secondary" onPress={() => speak(word.example_reading || word.example_sentence)} />
          {word.example_source ? <View style={styles.source}>
            <Text style={styles.sourceTitle}>Tatoeba · CC BY 2.0 FR</Text>
            <Text selectable style={styles.caption}>日文：{word.example_source.japanese_author}{'\n'}{word.example_source.japanese_url}</Text>
            <Text selectable style={styles.caption}>译文：{word.example_source.translation_author}{'\n'}{word.example_source.translation_url}</Text>
            {word.example_source.transcription_reviewer ? <Text style={styles.caption}>读音校对：{word.example_source.transcription_reviewer}</Text> : null}
          </View> : null}
        </> : <Text style={styles.muted}>生活例句与读音待补充。</Text>}
      </View>
      {word.is_candidate ? <Text style={styles.caption}>这条词汇为候选数据，释义、读音、场景和例句仍需人工核验。</Text> : null}
    </>}
    {speechError ? <Text accessibilityRole="alert" style={styles.error}>播放失败：{speechError}</Text> : null}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background }, content: { width: '100%', maxWidth: contentWidth, alignSelf: 'center', padding: 20, gap: 16, paddingBottom: 40 },
  muted: { color: palette.muted, fontSize: 14, lineHeight: 23 }, tags: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  scene: { color: palette.primary, fontSize: 14, fontWeight: '600' }, badge: { backgroundColor: '#EFEDF5', color: '#605578', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, fontSize: 12 },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 20, padding: 22, gap: 14 },
  term: { color: palette.ink, fontSize: 34, fontWeight: '700' }, reading: { color: palette.primary, fontSize: 18 }, meaning: { color: palette.ink, fontSize: 22, fontWeight: '600', lineHeight: 32 },
  body: { color: palette.ink, fontSize: 16, lineHeight: 26 }, heading: { color: palette.ink, fontSize: 18, fontWeight: '700' }, sentence: { color: palette.ink, fontSize: 20, lineHeight: 32 },
  source: { backgroundColor: palette.background, borderRadius: 12, padding: 12, gap: 8 }, sourceTitle: { color: palette.muted, fontSize: 12, fontWeight: '600' }, caption: { color: palette.muted, fontSize: 12, lineHeight: 20 }, error: { color: palette.error, fontSize: 14, lineHeight: 23 },
});
