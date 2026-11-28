import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { HeaderActions, HeaderLogo } from '@/components/HeaderParts';
import { NavIcon } from '@/components/NavIcon';
import type { NavIconKey } from '@/constants/navIconXml';
import { FONTS } from '@/components/Text';
import { colors } from '@/constants/theme';

const tabIcon = (name: NavIconKey) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <NavIcon name={name} color={color} size={size} />;
  };

export default function TabLayout() {
  return <Tabs
    screenOptions={{
      headerTitleAlign: 'center',
      headerShadowVisible: false,
      headerStyle: { backgroundColor: colors.background },
      // 모든 탭이 같은 좌우 헤더(앱 아이콘, 알림·메뉴)를 쓴다. 가운데는 탭 제목이다.
      headerLeft: () => <HeaderLogo />,
      headerLeftContainerStyle: { paddingLeft: 16 },
      headerRight: () => <HeaderActions />,
      headerRightContainerStyle: { paddingRight: 8 },
      headerTitleStyle: { color: colors.text, fontFamily: FONTS.semibold },
      tabBarLabelStyle: { fontFamily: FONTS.regular },
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border },
      sceneStyle: { backgroundColor: colors.background },
    }}
  >
    <Tabs.Screen
      name="index"
      options={{
        title: '홈',
        // 탭 이름은 '홈'으로 두고, 헤더 가운데 제목만 비운다.
        headerTitle: '',
        tabBarIcon: tabIcon('home'),
      }}
    />
    <Tabs.Screen name="transactions" options={{ title: '내역', tabBarIcon: tabIcon('transactions') }} />
    <Tabs.Screen name="analysis" options={{ title: '분석', tabBarIcon: tabIcon('analysis') }} />
    <Tabs.Screen name="subscriptions" options={{ title: '고정지출', tabBarIcon: tabIcon('subscription') }} />
    <Tabs.Screen name="reports" options={{ title: '리포트', tabBarIcon: tabIcon('report') }} />
  </Tabs>;
}
