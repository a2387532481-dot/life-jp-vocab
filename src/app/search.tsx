import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/app-button';
import { ScreenHeader } from '@/components/screen-header';
import { contentWidth, palette } from '@/constants/app-theme';
import { searchWords, type SearchResult, type WordStatus } from '@/db';
import { useDatabase } from '@/db/context';
import { SCENES, type SceneTag } from '@/types';

const statusLabels: Record<WordStatus, string> = { new: '未学', learned: '已学', archived: '已跳过' };

export default function SearchScreen() {
  const db = useDatabase();
  const [query, setQuery] = useState('');
  const [scene, setScene] = useState<SceneTag | undefined>();
  const [status, setStatus] = useState<WordStatus | undefined>();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const requestId = useRef(0);
  const pageLock = useRef(false);
  const list = useRef<FlatList<SearchResult>>(null);

  // Invalidate both first-page and pagination responses as soon as input changes.
  const changeFilter = (change: () => void) => {
    requestId.current += 1;
    pageLock.current = false;
    setLoading(true); setLoadingMore(false); setError(null); setResults([]); setTotal(0);
    change();
  };

  useEffect(() => {
    const id = ++requestId.current;
    let active = true;
    list.current?.scrollToOffset({ offset: 0, animated: false });
    const timer = setTimeout(() => {
      searchWords(db, query, { scene, status }).then((page) => {
        if (active && id === requestId.current) { setResults(page.words); setTotal(page.total); }
      }).catch((reason: unknown) => {
        if (active && id === requestId.current) setError(reason instanceof Error ? reason.message : String(reason));
      }).finally(() => { if (active && id === requestId.current) setLoading(false); });
    }, 180);
    return () => { active = false; clearTimeout(timer); if (id === requestId.current) requestId.current += 1; };
  }, [db, query, scene, status, retry]);

  async function loadMore() {
    if (loading || pageLock.current || results.length >= total) return;
    pageLock.current = true; setLoadingMore(true); setError(null);
    const id = requestId.current;
    try {
      const page = await searchWords(db, query, { scene, status, offset: results.length });
      if (id === requestId.current) { setResults((previous) => [...previous, ...page.words]); setTotal(page.total); }
    } catch (reason) {
      if (id === requestId.current) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (id === requestId.current) { pageLock.current = false; setLoadingMore(false); }
    }
  }

  return <SafeAreaView style={styles.safe}>
    <View style={styles.container}>
      <View style={styles.top}>
        <ScreenHeader title="搜索词库" />
        <Text style={styles.muted}>随时查词，找到生活中想说的那一句。</Text>
        <View style={styles.searchBox}>
          <TextInput
            accessibilityLabel="搜索日文、假名或中文释义"
            placeholder="输入日文、假名或中文"
            placeholderTextColor={palette.muted}
            value={query}
            onChangeText={(value) => changeFilter(() => setQuery(value))}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => Keyboard.dismiss()}
            maxLength={100}
            style={styles.input}
          />
          {query ? <Pressable accessibilityRole="button" accessibilityLabel="清空搜索" onPress={() => changeFilter(() => setQuery(''))} style={styles.clear}><Text style={styles.clearText}>清空</Text></Pressable> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
          {[{ tag: undefined, label: '全部场景' }, ...SCENES].map((item) => <Pressable key={item.tag ?? 'all'} accessibilityRole="button" accessibilityState={{ selected: scene === item.tag }} style={[styles.chip, scene === item.tag && styles.chosen]} onPress={() => { if (scene !== item.tag) changeFilter(() => setScene(item.tag)); }}><Text style={[styles.chipText, scene === item.tag && styles.chosenText]}>{item.label}</Text></Pressable>)}
        </ScrollView>
        <View style={styles.statusRow}>
          {([undefined, 'new', 'learned', 'archived'] as const).map((item) => <Pressable key={item ?? 'all'} accessibilityRole="button" accessibilityState={{ selected: status === item }} style={[styles.status, status === item && styles.statusChosen]} onPress={() => { if (status !== item) changeFilter(() => setStatus(item)); }}><Text style={[styles.chipText, status === item && styles.chosenText]}>{item ? statusLabels[item] : '全部'}</Text></Pressable>)}
        </View>
        <Text accessibilityLiveRegion="polite" style={styles.muted}>{loading ? '正在搜索…' : `找到 ${total.toLocaleString()} 个词条`}</Text>
      </View>
      <FlatList
        ref={list}
        data={loading ? [] : results}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={10}
        windowSize={7}
        contentContainerStyle={styles.results}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => <Pressable accessibilityRole="button" accessibilityLabel={`${item.display_text ?? item.kanji ?? item.reading}，${item.meaning_zh}，查看详情`} onPress={() => router.push({ pathname: '/word/[id]', params: { id: item.id } })} style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
          <View style={styles.resultHeading}><Text style={styles.term}>{item.display_text ?? item.kanji ?? item.reading}</Text><Text style={[styles.badge, item.status === 'learned' && styles.learnedBadge]}>{statusLabels[item.status]}</Text></View>
          {(item.display_text ?? item.kanji ?? item.reading) !== item.reading ? <Text style={styles.reading}>{item.reading}</Text> : null}
          <Text numberOfLines={2} style={styles.meaning}>{item.meaning_zh}</Text>
          <View style={styles.resultFoot}><Text style={styles.caption}>{SCENES.find((entry) => entry.tag === item.scene_tag)?.label}</Text>{item.is_candidate ? <Text style={styles.candidate}>候选待校对</Text> : null}<Text style={styles.detailLink}>详情 ›</Text></View>
        </Pressable>}
        ListEmptyComponent={<View style={styles.empty}>{loading ? <ActivityIndicator color={palette.primary} /> : !error ? <><Text style={styles.emptyTitle}>暂时没有找到</Text><Text style={styles.emptyText}>试试更短的日文、假名或中文释义，{scene || status ? '也可以重置筛选。' : '或换个关键词。'}</Text>{scene || status ? <AppButton label="重置筛选" variant="secondary" onPress={() => changeFilter(() => { setScene(undefined); setStatus(undefined); })} /> : null}</> : null}</View>}
        ListFooterComponent={<View style={styles.footer}>
          {error ? <View accessibilityRole="alert" style={styles.errorBox}><Text style={styles.error}>搜索失败：{error}</Text><AppButton label="重试" variant="secondary" onPress={() => results.length ? void loadMore() : changeFilter(() => setRetry((value) => value + 1))} /></View> : null}
          {!loading && !error && results.length < total ? <AppButton label={loadingMore ? '正在加载…' : '加载更多'} disabled={loadingMore} variant="secondary" onPress={() => void loadMore()} /> : null}
          {!loading && results.length > 0 ? <Text style={styles.emptyText}>已显示 {results.length} / {total} · 查词不会改变学习进度</Text> : null}
        </View>}
      />
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background }, container: { flex: 1, width: '100%', maxWidth: contentWidth, alignSelf: 'center' },
  top: { padding: 20, paddingBottom: 10, gap: 12 }, muted: { color: palette.muted, fontSize: 13, lineHeight: 21 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.surface, borderWidth: 1, borderColor: '#BAC9DA', borderRadius: 14, overflow: 'hidden' },
  input: { flex: 1, minWidth: 0, minHeight: 50, padding: 14, fontSize: 16, color: palette.ink }, clear: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14 }, clearText: { color: palette.primary, fontSize: 14 },
  chips: { gap: 8 }, chip: { minHeight: 44, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface, justifyContent: 'center' },
  chipText: { color: palette.muted, fontSize: 13, textAlign: 'center' }, chosen: { backgroundColor: palette.primary, borderColor: palette.primary }, chosenText: { color: palette.surface, fontWeight: '600' },
  statusRow: { flexDirection: 'row', gap: 4, backgroundColor: '#EAE9E4', padding: 4, borderRadius: 12 }, status: { flex: 1, minHeight: 44, paddingVertical: 12, borderRadius: 9, justifyContent: 'center' }, statusChosen: { backgroundColor: palette.primary },
  results: { padding: 20, paddingTop: 6, paddingBottom: 32 }, separator: { height: 12 },
  result: { backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 17, gap: 7 },
  resultHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 }, term: { color: palette.ink, fontSize: 22, fontWeight: '700', flex: 1 },
  badge: { color: palette.muted, backgroundColor: '#F0F0EB', fontSize: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, overflow: 'hidden' }, learnedBadge: { backgroundColor: palette.greenSoft, color: palette.green },
  reading: { color: palette.primary, fontSize: 14 }, meaning: { color: palette.ink, fontSize: 15, lineHeight: 23 },
  resultFoot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 3 }, caption: { color: palette.muted, fontSize: 12 }, candidate: { color: '#605578', fontSize: 11 }, detailLink: { color: palette.primary, fontSize: 12, marginLeft: 'auto' },
  empty: { paddingVertical: 32, alignItems: 'center', gap: 14 }, emptyTitle: { color: palette.ink, fontSize: 18, fontWeight: '600' }, emptyText: { color: palette.muted, fontSize: 13, lineHeight: 21, textAlign: 'center' },
  footer: { gap: 16, marginTop: 16 }, errorBox: { gap: 12 }, error: { color: palette.error, fontSize: 14, lineHeight: 22 }, pressed: { opacity: 0.6 },
});
