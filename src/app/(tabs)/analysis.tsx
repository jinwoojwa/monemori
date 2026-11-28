import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Screen } from '@/components/Screen';
import { colors, radius } from '@/constants/theme';

/** 분석 탭: 내역을 차트로 분석해 주는 화면. 아직 내용이 없는 자리표시자다. */
export default function AnalysisScreen() {
  return (
    <Screen>
      <View style={styles.empty}>
        <Text style={styles.title}>분석</Text>
        <Text style={styles.caption}>내역을 차트로 분석해 드릴 예정이에요.</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { padding: 20, borderRadius: radius.card, backgroundColor: colors.surfaceMuted, gap: 6 },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  caption: { color: colors.textMuted, fontSize: 14 },
});
