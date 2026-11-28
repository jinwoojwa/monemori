import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { DatePickerModal } from '@/components/DatePickerModal';

function setup(props: Partial<React.ComponentProps<typeof DatePickerModal>> = {}) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  // 오늘을 2026-06-15로 고정한다.
  const view = render(<DatePickerModal visible selected="2026-03-10" today="2026-06-15" onSelect={onSelect} onClose={onClose} {...props} />);
  return { onSelect, onClose, view };
}

describe('DatePickerModal', () => {
  it('열려 있지 않으면 아무것도 그리지 않는다', async () => {
    await setup({ visible: false }).view;

    expect(screen.queryByTestId('date-picker')).toBeNull();
  });

  it('선택한 날짜의 달에서 시작하고 요일 머리글과 그 달의 모든 날짜를 보여준다', async () => {
    await setup().view;

    expect(screen.getByText('2026년 3월')).toBeTruthy();
    for (const weekday of ['일', '월', '화', '수', '목', '금', '토']) expect(screen.getByText(weekday)).toBeTruthy();
    expect(screen.getByLabelText('2026년 3월 1일')).toBeTruthy();
    expect(screen.getByLabelText('2026년 3월 31일')).toBeTruthy();
    expect(screen.queryByLabelText('2026년 3월 32일')).toBeNull();
    expect(screen.getByLabelText('2026년 3월 10일').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('2026년 3월 11일').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('날짜를 누르면 onSelect에 YYYY-MM-DD를 넘기고 닫는다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('2026년 3월 5일'));

    expect(onSelect).toHaveBeenCalledWith('2026-03-05');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('화살표로 달을 넘기고 연도 경계를 넘으며, 이번 달 이후로는 넘어가지 않는다', async () => {
    const { onSelect, view } = setup({ selected: '2026-01-20' });
    await view;

    await fireEvent.press(screen.getByLabelText('이전 달'));
    expect(screen.getByText('2025년 12월')).toBeTruthy();
    expect(screen.getByLabelText('2025년 12월 31일')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('다음 달'));
    await fireEvent.press(screen.getByLabelText('다음 달'));
    expect(screen.getByText('2026년 2월')).toBeTruthy();
    // 2026년 2월은 28일까지다.
    expect(screen.getByLabelText('2026년 2월 28일')).toBeTruthy();
    expect(screen.queryByLabelText('2026년 2월 29일')).toBeNull();

    await fireEvent.press(screen.getByLabelText('2026년 2월 14일'));
    expect(onSelect).toHaveBeenCalledWith('2026-02-14');
  });

  it('이번 달에서는 다음 달로 갈 수 없다', async () => {
    await setup({ selected: '2026-06-01' }).view;

    await fireEvent.press(screen.getByLabelText('다음 달'));

    expect(screen.getByText('2026년 6월')).toBeTruthy();
    expect(screen.queryByText('2026년 7월')).toBeNull();
  });

  it('윤년의 2월은 29일까지 보여준다', async () => {
    await setup({ selected: '2024-02-10' }).view;

    expect(screen.getByLabelText('2024년 2월 29일')).toBeTruthy();
    expect(screen.queryByLabelText('2024년 2월 30일')).toBeNull();
  });

  it('오늘 이후(미래) 날짜는 비활성이라 누를 수 없고, 오늘까지는 고를 수 있다', async () => {
    const { onSelect, view } = setup({ selected: '2026-06-01' });
    await view;

    expect(screen.getByLabelText('2026년 6월 16일').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByLabelText('2026년 6월 30일'));
    expect(onSelect).not.toHaveBeenCalled();

    expect(screen.getByLabelText('2026년 6월 15일').props.accessibilityState).toMatchObject({ disabled: false });
    await fireEvent.press(screen.getByLabelText('2026년 6월 15일'));
    expect(onSelect).toHaveBeenCalledWith('2026-06-15');
  });

  it('오늘 버튼은 오늘 날짜를 선택한다', async () => {
    const { onSelect, onClose, view } = setup({ selected: '2025-01-01' });
    await view;

    await fireEvent.press(screen.getByText('오늘'));

    expect(onSelect).toHaveBeenCalledWith('2026-06-15');
    expect(onClose).toHaveBeenCalled();
  });

  it('바깥(배경)을 누르면 선택 없이 닫힌다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('날짜 선택 닫기'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  describe('달력 높이', () => {
    const gridHeight = () => StyleSheet.flatten(screen.getByTestId('date-grid').props.style).minHeight;

    it('줄 수가 다른 달(4줄·5줄·6줄)에서도 격자 높이가 같다', async () => {
      // 2026-02는 4줄, 2026-06은 5줄, 2026-05는 6줄(5월 1일이 금요일, 31일까지).
      const heights: number[] = [];
      for (const selected of ['2026-02-10', '2026-03-10', '2026-05-10']) {
        const { unmount } = await render(<DatePickerModal visible selected={selected} today="2026-06-15" onSelect={jest.fn()} onClose={jest.fn()} />);
        heights.push(gridHeight());
        await unmount();
      }

      expect(new Set(heights).size).toBe(1);
      expect(heights[0]).toBe(6 * 44);
    });

    it('6줄인 달의 마지막 날짜까지 모두 보인다', async () => {
      await setup({ selected: '2026-05-10' }).view;

      expect(screen.getByLabelText('2026년 5월 31일')).toBeTruthy();
    });

    it('월을 넘겨도 높이 설정이 그대로다', async () => {
      await setup({ selected: '2026-02-10' }).view;
      const before = gridHeight();

      await fireEvent.press(screen.getByLabelText('다음 달'));

      expect(screen.getByText('2026년 3월')).toBeTruthy();
      expect(gridHeight()).toBe(before);
    });
  });
});
