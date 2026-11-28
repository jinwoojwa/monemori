import { Tabs } from 'expo-router';
import { HeaderActions, HeaderLogo } from '@/components/HeaderParts';
import { colors } from '@/constants/theme';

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
        headerLeft: () => <HeaderLogo />,
        headerLeftContainerStyle: { paddingLeft: 16 },
        headerRight: () => <HeaderActions />,
        headerRightContainerStyle: { paddingRight: 8 },
      }}
    />
    <Tabs.Screen name="transactions" options={{ title: '내역' }} />
    <Tabs.Screen name="subscriptions" options={{ title: '구독' }} />
    <Tabs.Screen name="reports" options={{ title: '리포트' }} />
  </Tabs>;
}
