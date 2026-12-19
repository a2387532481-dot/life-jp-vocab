import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { contentWidth } from '@/constants/app-theme';
import { getSceneCounts, getSettings, restoreAllArchived, setSetting } from '@/db';
import { createBackup, parseBackup, restoreBackup } from '@/db/backup';
import { useDatabase } from '@/db/context';
import { DEFAULT_SETTINGS, type CardMode } from '@/types';

export default function SettingsScreen() {
  const db = useDatabase();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [limit, setLimit] = useState('20');
  const [archived, setArchived] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [values, counts] = await Promise.all([getSettings(db), getSceneCounts(db)]);
    setSettings(values); setLimit(values.daily_new_limit === 'unlimited' ? '20' : values.daily_new_limit); setArchived(counts.reduce((sum, item) => sum + item.archived, 0));
  }, [db]);
  useFocusEffect(useCallback(() => { refresh().catch((error: unknown) => Alert.alert('加载失败', String(error))); }, [refresh]));

  async function update(key: keyof typeof DEFAULT_SETTINGS, value: string) {
    try { await setSetting(db, key, value); await refresh(); } catch (error) { Alert.alert('保存失败', String(error)); }
  }
  function saveLimit() {
    if (!/^\d+$/.test(limit) || Number(limit) > 1000) { Alert.alert('请输入 0 到 1000 之间的整数'); return; }
    update('daily_new_limit', String(Number(limit)));
  }
  function restoreSkipped() {
    Alert.alert('恢复已跳过的词？', `将恢复 ${archived} 个词，已有复习进度会保留。`, [
      { text: '取消', style: 'cancel' },
      { text: '恢复', onPress: () => { restoreAllArchived(db).then(refresh).catch((error: unknown) => Alert.alert('恢复失败', String(error))); } },
    ]);
  }
  async function exportProgress() {
    if (busy) return;
    setBusy(true);
    try {
      if (!await Sharing.isAvailableAsync()) throw new Error('此设备暂不支持分享文件');
      const file = new File(Paths.cache, `life-jp-backup-${Date.now()}.json`);
      await file.write(JSON.stringify(await createBackup(db), null, 2));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: '保存学习进度', UTI: 'public.json' });
    } catch (error) { Alert.alert('导出失败', error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  }
  async function importProgress() {
    if (busy) return;
    setBusy(true);
    try {
      const selected = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
      if (selected.canceled) return;
      const asset = selected.assets[0];
      if (asset.size && asset.size > 10 * 1024 * 1024) throw new Error('备份文件超过 10 MB');
      const backup = await parseBackup(await new File(asset.uri).text(), db);
      Alert.alert('覆盖当前进度？', `备份包含 ${backup.review_cards.length} 条复习记录。导入会覆盖本机全部复习记录和设置，请先导出当前进度。`, [
        { text: '取消', style: 'cancel' },
        { text: '确认覆盖', style: 'destructive', onPress: () => { restoreBackup(db, backup).then(refresh).then(() => Alert.alert('导入成功')).catch((error: unknown) => Alert.alert('导入失败，原进度未更改', String(error))); } },
      ]);
    } catch (error) { Alert.alert('无法导入', error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  }

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <ScreenHeader title="设置" />
    <Text style={styles.heading}>学习偏好</Text>
    <View style={styles.card}>
      <View style={styles.row}><Text style={styles.text}>新词不限量</Text><Switch value={settings.daily_new_limit === 'unlimited'} onValueChange={(value) => update('daily_new_limit', value ? 'unlimited' : DEFAULT_SETTINGS.daily_new_limit)} /></View>
      {settings.daily_new_limit !== 'unlimited' ? <View style={styles.row}><Text style={styles.text}>每日新词目标</Text><View style={styles.row}><TextInput style={styles.input} value={limit} onChangeText={setLimit} keyboardType="number-pad" maxLength={4} accessibilityLabel="每日新词目标" /><Pressable onPress={saveLimit}><Text style={styles.link}>保存</Text></Pressable></View></View> : null}
      <Text style={styles.muted}>达到目标后仍可手动加学；开启不限量后，每次接着学 20 个新词。设为 0 时仅安排复习，到期复习始终不受新词目标限制。</Text>
      <View style={styles.row}><Text style={styles.text}>默认隐藏假名</Text><Switch value={settings.hide_kana_default === 'true'} onValueChange={(value) => update('hide_kana_default', String(value))} /></View>
      <View style={styles.row}><Text style={styles.text}>切卡自动朗读</Text><Switch value={settings.auto_speak === 'true'} onValueChange={(value) => update('auto_speak', String(value))} /></View>
      <Text style={styles.text}>默认卡片模式</Text>
      <View style={styles.row}>{(['word', 'context'] as CardMode[]).map((mode) => <Pressable key={mode} style={[styles.option, settings.default_card_mode === mode && styles.chosen]} onPress={() => update('default_card_mode', mode)}><Text style={styles.link}>{mode === 'word' ? '单词模式' : '场景短语'}</Text></Pressable>)}</View>
    </View>
    <Text style={styles.heading}>数据管理</Text>
    <View style={styles.card}>
      <View style={styles.row}><Text style={styles.text}>已跳过 {archived} 词</Text><Pressable disabled={!archived} onPress={restoreSkipped}><Text style={[styles.link, !archived && styles.disabled]}>全部恢复</Text></Pressable></View>
      <Pressable disabled={busy} onPress={exportProgress} style={styles.button}><Text style={styles.buttonText}>导出复习进度 JSON</Text></Pressable>
      <Pressable disabled={busy} onPress={importProgress} style={styles.outline}><Text style={styles.link}>导入复习进度 JSON</Text></Pressable>
      <Text style={styles.muted}>建议定期导出备份，卸载 App 前尤其重要。</Text>
    </View>
    <Text style={styles.heading}>关于与开源</Text>
    <View style={styles.card}>
      <Text style={styles.text}>App 源代码：MIT 协议</Text>
      <Text style={styles.muted}>内置 30 条种子词和 1,629 条公开词典候选。候选词已标记“候选待校对”，场景、词义、语体和例句需要逐条核验。</Text>
      <Text style={styles.muted}>候选词及中文释义源自 JMdict/Tomoshi（CC BY-SA 4.0）；部分例句来自 Tatoeba（CC BY 2.0 FR）。作者与来源链接显示在相应词卡背面。</Text>
    </View>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F6F2' }, content: { width: '100%', maxWidth: contentWidth, alignSelf: 'center', padding: 20, gap: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: '#1F2421' }, heading: { fontSize: 19, fontWeight: '700', color: '#1F2421' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E2D8', borderRadius: 18, padding: 18, gap: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  text: { color: '#1F2421', fontSize: 16 }, muted: { color: '#646B66', fontSize: 14, lineHeight: 22 },
  link: { color: '#2C4A6E', fontSize: 15, fontWeight: '600' }, input: { color: '#1F2421', borderWidth: 1, borderColor: '#E6E2D8', borderRadius: 8, minWidth: 55, minHeight: 44, padding: 7, textAlign: 'center' },
  option: { flex: 1, borderWidth: 1, borderColor: '#E6E2D8', borderRadius: 10, padding: 12, alignItems: 'center' }, chosen: { backgroundColor: '#E7F2EC', borderColor: '#2C4A6E' },
  button: { backgroundColor: '#2C4A6E', padding: 14, borderRadius: 12, alignItems: 'center' }, buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  outline: { borderColor: '#2C4A6E', borderWidth: 1, padding: 14, borderRadius: 12, alignItems: 'center' }, disabled: { opacity: 0.4 },
});
