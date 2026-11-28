import { render, screen } from '@testing-library/react-native';
import { colors } from '@/constants/theme';
import TabLayout from '@/src/app/(tabs)/_layout';

let mockScreenOptions: Record<string, unknown> = {};
// 탭 내비게이터 대신 screenOptions를 붙잡고, 각 탭의 이름과 제목만 그린다.
jest.mock('expo-router', () => {
  const React = require('react');
  const { Text } = require('react-native');
  const Tabs = ({ children, screenOptions }: { children: unknown; screenOptions: Record<string, unknown> }) => {
    mockScreenOptions = screenOptions;
    return React.createElement(React.Fragment, null, children);
  };
  Tabs.Screen = ({ name, options }: { name: string; options?: { title?: string; headerTitle?: string; headerLeft?: () => unknown; headerRight?: () => unknown } }) =>
    React.createElement(
      React.Fragment,
      null,
      React.createElement(Text, null, `${name}:${options?.title}`),
      options?.headerTitle === '' ? React.createElement(Text, null, `${name}:헤더제목없음`) : null,
      options?.headerLeft ? options.headerLeft() : null,
      options?.headerRight ? options.headerRight() : null,
    );
  return { Tabs };
});

describe('탭 레이아웃', () => {
  it('탭 4개가 순서대로 있다', async () => {
    await render(<TabLayout />);

    expect(screen.getByText('index:홈')).toBeTruthy();
    expect(screen.getByText('transactions:내역')).toBeTruthy();
    expect(screen.getByText('subscriptions:구독')).toBeTruthy();
    expect(screen.getByText('reports:리포트')).toBeTruthy();
  });

  it('홈 탭에만 왼쪽 로고와 오른쪽 알림·메뉴 버튼이 붙는다', async () => {
    await render(<TabLayout />);

    expect(screen.getAllByLabelText('Monity 로고')).toHaveLength(1);
    expect(screen.getAllByLabelText('알림')).toHaveLength(1);
    expect(screen.getAllByLabelText('메뉴')).toHaveLength(1);
  });

  it('홈 헤더 가운데 제목은 비우되 탭 이름은 홈으로 유지한다', async () => {
    await render(<TabLayout />);

    expect(screen.getByText('index:홈')).toBeTruthy();
    expect(screen.getByText('index:헤더제목없음')).toBeTruthy();
    expect(screen.queryByText('transactions:헤더제목없음')).toBeNull();
  });

  it('테마 토큰으로 헤더·탭 바·배경 색을 지정한다', async () => {
    await render(<TabLayout />);

    expect(mockScreenOptions).toMatchObject({
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textMuted,
      sceneStyle: { backgroundColor: colors.background },
      headerStyle: { backgroundColor: colors.background },
    });
  });
});
