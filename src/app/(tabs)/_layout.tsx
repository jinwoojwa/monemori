import { Tabs } from 'expo-router';

export default function TabLayout() {
  return <Tabs screenOptions={{ headerTitleAlign: 'center' }}>
    <Tabs.Screen name="index" options={{ title: '홈' }} />
    <Tabs.Screen name="transactions" options={{ title: '내역' }} />
    <Tabs.Screen name="subscriptions" options={{ title: '구독' }} />
    <Tabs.Screen name="reports" options={{ title: '리포트' }} />
  </Tabs>;
}
