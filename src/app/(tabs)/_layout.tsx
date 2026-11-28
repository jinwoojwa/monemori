import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { HeaderActions, HeaderLogo } from '@/components/HeaderParts';
import { NavIcon } from '@/components/NavIcon';
import type { NavIconKey } from '@/constants/navIconXml';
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
      headerTitleStyle: { color: colors.text, fontWeight: '600' },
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
        headerLeft: () => <HeaderLogo />,
        headerLeftContainerStyle: { paddingLeft: 16 },
        headerRight: () => <HeaderActions />,
        headerRightContainerStyle: { paddingRight: 8 },
      }}
    />
    <Tabs.Screen name="transactions" options={{ title: '내역', tabBarIcon: tabIcon('transactions') }} />
    <Tabs.Screen name="analysis" options={{ title: '분석', tabBarIcon: tabIcon('analysis') }} />
    <Tabs.Screen name="subscriptions" options={{ title: '구독', tabBarIcon: tabIcon('subscription') }} />
    <Tabs.Screen name="reports" options={{ title: '리포트', tabBarIcon: tabIcon('report') }} />
  </Tabs>;
}
