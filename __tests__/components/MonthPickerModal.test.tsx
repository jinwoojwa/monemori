import { fireEvent, render, screen } from '@testing-library/react-native';
import { MonthPickerModal } from '@/components/MonthPickerModal';

// 오늘을 2026년 6월로 고정한다.
jest.mock('@/lib/month', () => {
  const actual = jest.requireActual('@/lib/month');
  return { ...actual, currentMonth: () => '2026-06', isFutureMonth: (month: string) => month > '2026-06' };
});

function setup(props: Partial<React.ComponentProps<typeof MonthPickerModal>> = {}) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  const view = render(<MonthPickerModal visible selected="2026-03" onSelect={onSelect} onClose={onClose} {...props} />);
  return { onSelect, onClose, view };
}

describe('MonthPickerModal', () => {
  it('열려 있지 않으면 아무것도 그리지 않는다', async () => {
    await setup({ visible: false }).view;

    expect(screen.queryByTestId('month-picker')).toBeNull();
  });

  it('선택한 월의 연도에서 시작하고 선택한 월이 표시된다', async () => {
    await setup().view;

    expect(screen.getByText('2026년')).toBeTruthy();
    expect(screen.getByLabelText('2026년 3월').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('2026년 4월').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('월을 누르면 onSelect에 YYYY-MM을 넘기고 닫는다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('2026년 5월'));

    expect(onSelect).toHaveBeenCalledWith('2026-05');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('이번 달 이후(미래)는 누를 수 없다', async () => {
    const { onSelect, view } = setup();
    await view;

    expect(screen.getByLabelText('2026년 7월').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByLabelText('2026년 7월'));

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByLabelText('2026년 6월').props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('연도 화살표로 이전 연도의 월을 고를 수 있고, 올해보다 뒤로는 갈 수 없다', async () => {
    const { onSelect, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('다음 연도'));
    expect(screen.getByText('2026년')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('이전 연도'));
    expect(screen.getByText('2025년')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('2025년 12월'));

    expect(onSelect).toHaveBeenCalledWith('2025-12');
  });

  it('이전 연도에서는 모든 월을 고를 수 있다 (미래 제한은 올해에만 해당)', async () => {
    await setup().view;

    await fireEvent.press(screen.getByLabelText('이전 연도'));

    expect(screen.getByLabelText('2025년 12월').props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('기록이 있는 달에만 점을 표시한다', async () => {
    await setup({ markedMonths: ['2026-03', '2026-05'] }).view;

    expect(screen.getByTestId('month-dot-2026-03')).toBeTruthy();
    expect(screen.getByTestId('month-dot-2026-05')).toBeTruthy();
    expect(screen.queryByTestId('month-dot-2026-04')).toBeNull();
  });

  it('이번 달 버튼은 이번 달을 선택한다', async () => {
    const { onSelect, onClose, view } = setup({ selected: '2025-01' });
    await view;

    await fireEvent.press(screen.getByText('이번 달'));

    expect(onSelect).toHaveBeenCalledWith('2026-06');
    expect(onClose).toHaveBeenCalled();
  });

  it('바깥(배경)을 누르면 선택 없이 닫힌다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('월 선택 닫기'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
