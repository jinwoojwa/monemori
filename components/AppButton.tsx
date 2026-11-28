import { Pressable, StyleSheet, type ColorValue } from 'react-native';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';

/**
 * 글자만 있는 버튼. react-native의 Button은 시스템 폰트를 쓰므로 앱 폰트(Pretendard)를 쓰는 이것으로 대신한다.
 * color는 글자색이다.
 */
export function AppButton({ title, onPress, color = colors.primary, disabled }: { title: string; onPress: () => void; color?: ColorValue; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" hitSlop={6} style={styles.button}>
      <Text style={[styles.text, { color }, disabled && styles.disabled]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 40, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
});
