import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { initializeDatabase } from '@/lib/database';

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => { initializeDatabase().finally(() => setReady(true)); }, []);
  if (!ready) return <View style={styles.loading}><ActivityIndicator size="large" /></View>;

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
