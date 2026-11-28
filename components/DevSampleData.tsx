import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { clearSampleData, seedSampleData } from '@/lib/sampleData';
import { colors, radius } from '@/constants/theme';

/** 개발 모드(`__DEV__`)에서만 보이는 샘플 데이터 넣기·지우기. 릴리스 빌드에서는 아무것도 그리지 않는다. */
export function DevSampleData({ onChanged }: { onChanged: () => void }) {
  if (!__DEV__) return null;

  async function run(action: () => Promise<{ transactions: number; subscriptions: number }>, verb: string) {
    try {
      const result = await action();
      onChanged();
      Alert.alert(`샘플 데이터 ${verb}`, `내역 ${result.transactions}건, 고정지출 ${result.subscriptions}건`);
    } catch (e) {
      Alert.alert(`샘플 데이터를 ${verb}지 못했습니다`, e instanceof Error ? e.message : '알 수 없는 오류');
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>개발용 샘플 데이터</Text>
      <Text style={styles.caption}>{`개발 모드에서만 보입니다. '[샘플]'로 시작하는 데이터만 지웁니다. 월 예산은 미설정일 때만 100만 원으로 설정하며 지울 때는 유지합니다.`}</Text>
      <View style={styles.buttons}>
        <Pressable style={styles.button} onPress={() => run(() => seedSampleData(), '추가')}><Text style={styles.text}>샘플 데이터 넣기</Text></Pressable>
        <Pressable style={styles.button} onPress={() => run(clearSampleData, '삭제')}><Text style={styles.text}>샘플 데이터 지우기</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.textSubtle, borderRadius: radius.card, padding: 14, gap: 8 },
  title: { fontWeight: '600' },
  caption: { color: colors.textMuted, fontSize: 13 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  text: { color: colors.textStrong },
});
