import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';

/** 화면 오른쪽 아래에 떠 있는 추가(+) 버튼. 마지막 항목이 가려지지 않도록 목록 아래에 `FAB_SPACE` 높이의 여백을 둔다. */
export function Fab({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.fab} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={styles.plus}>+</Text>
    </Pressable>
  );
}

export const FAB_SPACE = 64;

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 20, bottom: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  plus: { color: colors.onPrimary, fontSize: 30, lineHeight: 34, fontWeight: '300' },
});
