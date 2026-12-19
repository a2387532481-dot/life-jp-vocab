import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/constants/app-theme';

export function ScreenHeader({ title }: { title: string }) {
  return <View style={styles.header}>
    <Pressable accessibilityRole="button" accessibilityLabel="返回上一页"
      onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
      <Text style={styles.backText}>‹ 返回</Text>
    </Pressable>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
  </View>;
}

const styles = StyleSheet.create({
  header: { gap: 8 }, back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingRight: 16 },
  backText: { color: palette.primary, fontSize: 16, fontWeight: '600' },
  title: { color: palette.ink, fontSize: 28, fontWeight: '700' }, pressed: { opacity: 0.5 },
});
