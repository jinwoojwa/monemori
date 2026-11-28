import { View, type ColorValue } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { NAV_ICON_XML, type NavIconKey } from '@/constants/navIconXml';

/** 하단 탭 아이콘. 선 색은 `color`(탭의 활성·비활성 색)를 따른다. */
export function NavIcon({ name, color, size = 24 }: { name: NavIconKey; color: ColorValue; size?: number }) {
  return (
    <View testID={`nav-icon-${name}`} style={{ width: size, height: size }}>
      <SvgXml xml={NAV_ICON_XML[name]} width={size} height={size} color={color} />
    </View>
  );
}
