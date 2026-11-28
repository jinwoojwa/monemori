import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { SvgXml } from 'react-native-svg';
import { CATEGORY_ICON_XML } from '@/constants/categoryIconXml';
import { categoryIconKey } from '@/constants/categories';
import { colors } from '@/constants/theme';
import type { TransactionType } from '@/types/domain';

/**
 * 카테고리 아이콘. 기본 카테고리는 제공된 SVG를, 그 밖의 카테고리(직접 입력 등)는
 * 이름의 첫 글자를 담은 이니셜 배지를 보여준다. 꾸밈용이라 스크린 리더에서는 숨긴다.
 */
export function CategoryIcon({ name, type, size = 32 }: { name: string; type?: TransactionType; size?: number }) {
  const key = categoryIconKey(name, type);
  const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
  if (key) {
    return (
      <View testID={`category-icon-${key}`} style={{ width: size, height: size }} {...hidden}>
        <SvgXml xml={CATEGORY_ICON_XML[key]} width={size} height={size} />
      </View>
    );
  }
  const initial = Array.from(name.trim())[0] ?? '?';
  return (
    <View testID="category-badge" style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]} {...hidden}>
      <Text style={[styles.initial, { fontSize: size * 0.45 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.primary, fontWeight: '600' },
});
