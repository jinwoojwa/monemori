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
  Tabs.Screen = ({ name, options }: { name: string; options?: { title?: string; headerTitle?: string; headerLeft?: () => unknown; headerRight?: () => unknown; tabBarIcon?: (p: { color: string; size: number }) => unknown } }) =>
    React.createElement(
      React.Fragment,
      null,
      React.createElement(Text, null, `${name}:${options?.title}`),
      options?.headerTitle === '' ? React.createElement(Text, null, `${name}:헤더제목없음`) : null,
      options?.tabBarIcon ? options.tabBarIcon({ color: '#123456', size: 24 }) : null,
      options?.headerLeft ? options.headerLeft() : null,
      options?.headerRight ? options.headerRight() : null,
    );
  return { Tabs };
});

describe('탭 레이아웃', () => {
  it('탭 5개(홈, 내역, 분석, 고정지출, 리포트)가 순서대로 있다', async () => {
    await render(<TabLayout />);

    expect(screen.getByText('index:홈')).toBeTruthy();
    expect(screen.getByText('transactions:내역')).toBeTruthy();
    expect(screen.getByText('analysis:분석')).toBeTruthy();
    expect(screen.getByText('subscriptions:고정지출')).toBeTruthy();
    expect(screen.getByText('reports:리포트')).toBeTruthy();

    // 홈 탭의 '헤더제목없음' 표시는 순서 검사에서 제외한다.
    const order = screen.getAllByText(/^[a-z]+:(?!헤더제목없음)[가-힣]+$/).map((node) => node.props.children as string);
    expect(order).toEqual(['index:홈', 'transactions:내역', 'analysis:분석', 'subscriptions:고정지출', 'reports:리포트']);
  });

  it('모든 탭이 같은 좌우 헤더(로고, 알림·메뉴)를 기본 옵션으로 공유하고 탭이 따로 덮어쓰지 않는다', async () => {
    await render(<TabLayout />);
    const { headerLeft, headerRight } = mockScreenOptions as { headerLeft: () => unknown; headerRight: () => unknown };

    // 기본 옵션에 있으므로 어느 탭에서든 같은 컴포넌트가 그려진다.
    expect(typeof headerLeft).toBe('function');
    expect(typeof headerRight).toBe('function');
    // 개별 탭 옵션에는 좌우 헤더가 없다.
    expect(screen.queryAllByLabelText('머니모리 로고')).toHaveLength(0);

    await render(<>{headerLeft()}{headerRight()}</>);
    expect(screen.getAllByLabelText('머니모리 로고')).toHaveLength(1);
    expect(screen.getAllByLabelText('알림')).toHaveLength(1);
    expect(screen.getAllByLabelText('메뉴')).toHaveLength(1);
  });

  it('홈 헤더 가운데 제목은 비우되 탭 이름은 홈으로 유지한다', async () => {
    await render(<TabLayout />);

    expect(screen.getByText('index:홈')).toBeTruthy();
    expect(screen.getByText('index:헤더제목없음')).toBeTruthy();
    expect(screen.queryByText('transactions:헤더제목없음')).toBeNull();
  });

  it('각 탭에 자기 아이콘이 붙는다', async () => {
    await render(<TabLayout />);
    const hidden = { includeHiddenElements: true };

    for (const key of ['home', 'transactions', 'analysis', 'subscription', 'report']) {
      expect(screen.getAllByTestId(`nav-icon-${key}`, hidden)).toHaveLength(1);
    }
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
