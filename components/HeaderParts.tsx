import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, radius } from '@/constants/theme';

/** 앱 아이콘이 정해지기 전까지 쓰는 자리표시자. */
export function HeaderLogo() {
  return (
    <View style={styles.logo} accessibilityLabel="Monity 로고">
      <Text style={styles.logoText}>M</Text>
    </View>
  );
}

function StrokeIcon({ paths, size = 24 }: { paths: string[]; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {paths.map((d) => <Path key={d} d={d} />)}
    </Svg>
  );
}

function HeaderIconButton({ label, paths, onPress }: { label: string; paths: string[]; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={styles.iconButton}>
      <StrokeIcon paths={paths} />
    </Pressable>
  );
}

const BELL_PATHS = ['M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 0 1-3.46 0'];
const MENU_PATHS = ['M3 6h18', 'M3 12h18', 'M3 18h18'];

/** 홈 헤더 오른쪽의 알림·메뉴 버튼. 동작은 아직 연결하지 않았다. */
export function HeaderActions({ onPressNotifications, onPressMenu }: { onPressNotifications?: () => void; onPressMenu?: () => void }) {
  return (
    <View style={styles.actions}>
      <HeaderIconButton label="알림" paths={BELL_PATHS} onPress={onPressNotifications} />
      <HeaderIconButton label="메뉴" paths={MENU_PATHS} onPress={onPressMenu} />
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { width: 32, height: 32, borderRadius: radius.card / 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: colors.onPrimary, fontSize: 18, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
