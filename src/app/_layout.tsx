import { Stack } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { initializeDatabase } from '@/db';
import { DatabaseContext } from '@/db/context';

let databasePromise: Promise<SQLiteDatabase> | undefined;

export default function RootLayout() {
  const [database, setDatabase] = useState<SQLiteDatabase | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    databasePromise ??= initializeDatabase().catch((reason: unknown) => {
      databasePromise = undefined;
      throw reason;
    });
    databasePromise.then((db) => {
      if (active) setDatabase(db);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : String(reason));
    });
    return () => { active = false; };
  }, []);

  if (error) return <View style={styles.center}><Text>数据加载失败：{error}</Text></View>;
  if (!database) return <View style={styles.center}><ActivityIndicator /><Text>正在准备词库…</Text></View>;

  return (
    <DatabaseContext.Provider value={database}>
      <Stack screenOptions={{ headerShown: false }} />
    </DatabaseContext.Provider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12, backgroundColor: '#F7F6F2' },
});
