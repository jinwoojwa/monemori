import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { FONTS, Text } from '@/components/Text';
import { initializeDatabase } from '@/lib/database';
import { colors } from '@/constants/theme';

type DatabaseState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

// 앱 폰트(Pretendard). 불러오는 동안은 로딩 화면을 보이고, 실패하면 시스템 폰트로 계속 진행한다.
const FONT_SOURCES = {
  [FONTS.regular]: require('@/assets/fonts/Pretendard-Regular.otf'),
  [FONTS.semibold]: require('@/assets/fonts/Pretendard-SemiBold.otf'),
  [FONTS.bold]: require('@/assets/fonts/Pretendard-Bold.otf'),
};

export default function RootLayout() {
  const [state, setState] = useState<DatabaseState>({ status: 'loading' });
  const [fontsLoaded, fontError] = useFonts(FONT_SOURCES);
  const fontsReady = fontsLoaded || fontError != null;

  const initialize = useCallback(() => {
    initializeDatabase().then(
      () => setState({ status: 'ready' }),
      (error: unknown) =>
        setState({ status: 'error', message: error instanceof Error ? error.message : '알 수 없는 오류' }),
    );
  }, []);
  useEffect(() => {
    initialize();
  }, [initialize]);

  const retry = () => {
    setState({ status: 'loading' });
    initialize();
  };

  if (state.status === 'loading' || !fontsReady) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>데이터를 불러오지 못했습니다</Text>
        <Text style={styles.description}>저장된 데이터는 삭제되지 않았습니다. 다시 시도해도 해결되지 않으면 앱을 완전히 종료한 뒤 다시 실행해 주세요.</Text>
        <Text style={styles.detail}>{state.message}</Text>
        <AppButton title="다시 시도" onPress={retry} />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 18, fontWeight: '600' },
  description: { color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
  detail: { color: colors.textSubtle, fontSize: 12, textAlign: 'center' },
});
