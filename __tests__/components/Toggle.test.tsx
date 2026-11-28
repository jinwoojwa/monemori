import { fireEvent, render, screen } from '@testing-library/react-native';
import { Animated, StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';
import { Toggle, TOGGLE_DURATION, TOGGLE_WIDTH } from '@/components/Toggle';

describe('Toggle', () => {
  afterEach(() => jest.restoreAllMocks());

  it('접근성에서 스위치로 읽히고 켜짐 여부를 알려 준다', async () => {
    await render(<Toggle value onValueChange={jest.fn()} accessibilityLabel="사용 중" />);

    const toggle = screen.getByLabelText('사용 중');
    expect(toggle.props.accessibilityRole).toBe('switch');
    expect(toggle.props.accessibilityState).toMatchObject({ checked: true });
  });

  it('누르면 반대 값으로 onValueChange를 부른다', async () => {
    const onValueChange = jest.fn();
    await render(<Toggle value={false} onValueChange={onValueChange} accessibilityLabel="사용 중" />);

    await fireEvent.press(screen.getByLabelText('사용 중'));

    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('가로가 기본 스위치(50)보다 넓다', async () => {
    await render(<Toggle value onValueChange={jest.fn()} accessibilityLabel="사용 중" />);

    const style = StyleSheet.flatten(screen.getByLabelText('사용 중').props.style);
    expect(TOGGLE_WIDTH).toBeGreaterThan(50);
    expect(style.width).toBe(TOGGLE_WIDTH);
    expect(style.height).toBe(30);
  });

  it('켜짐은 모카, 꺼짐은 연한 회색 트랙이다', async () => {
    const { rerender } = await render(<Toggle value onValueChange={jest.fn()} accessibilityLabel="사용 중" />);
    expect(StyleSheet.flatten(screen.getByLabelText('사용 중').props.style).backgroundColor).toBe(colors.primary);

    await rerender(<Toggle value={false} onValueChange={jest.fn()} accessibilityLabel="사용 중" />);
    expect(StyleSheet.flatten(screen.getByLabelText('사용 중').props.style).backgroundColor).toBe(colors.borderStrong);
  });

  it('손잡이는 짧은 시간(120ms) 동안만 네이티브 드라이버로 움직인다', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = await render(<Toggle value onValueChange={jest.fn()} accessibilityLabel="사용 중" />);
    timing.mockClear();

    await rerender(<Toggle value={false} onValueChange={jest.fn()} accessibilityLabel="사용 중" />);

    expect(TOGGLE_DURATION).toBeLessThanOrEqual(150);
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 0, duration: TOGGLE_DURATION, useNativeDriver: true }));
  });
});
