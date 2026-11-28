import { fireEvent, render, screen } from '@testing-library/react-native';
import { DayPickerModal } from '@/components/DayPickerModal';

function setup(props: Partial<React.ComponentProps<typeof DayPickerModal>> = {}) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  const view = render(<DayPickerModal visible selected={5} onSelect={onSelect} onClose={onClose} {...props} />);
  return { onSelect, onClose, view };
}

describe('DayPickerModal', () => {
  it('열려 있지 않으면 아무것도 그리지 않는다', async () => {
    await setup({ visible: false }).view;

    expect(screen.queryByTestId('day-picker')).toBeNull();
  });

  it('1일부터 31일까지 모두 보여주고 선택한 날을 표시한다', async () => {
    await setup().view;

    expect(screen.getByLabelText('매월 1일')).toBeTruthy();
    expect(screen.getByLabelText('매월 31일')).toBeTruthy();
    expect(screen.queryByLabelText('매월 32일')).toBeNull();
    expect(screen.getByLabelText('매월 5일').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('매월 6일').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('선택한 날이 없어도(null) 열린다', async () => {
    await setup({ selected: null }).view;

    expect(screen.getByLabelText('매월 1일').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('날짜를 누르면 onSelect에 일을 넘기고 닫는다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('매월 31일'));

    expect(onSelect).toHaveBeenCalledWith(31);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('배경을 누르면 선택 없이 닫힌다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('결제일 선택 닫기'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
