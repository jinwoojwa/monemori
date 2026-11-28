import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { CategoryPickerModal } from '@/components/CategoryPickerModal';

const OPTIONS = ['식비', '교통', '펫'];

function setup(props: Partial<React.ComponentProps<typeof CategoryPickerModal>> = {}) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  const view = render(
    <CategoryPickerModal visible type="expense" options={OPTIONS} selected="식비" onSelect={onSelect} onClose={onClose} {...props} />,
  );
  return { onSelect, onClose, view };
}

describe('CategoryPickerModal', () => {
  const hidden = { includeHiddenElements: true };

  it('열려 있지 않으면 아무것도 그리지 않는다', async () => {
    await setup({ visible: false }).view;

    expect(screen.queryByTestId('category-picker')).toBeNull();
  });

  it('주어진 카테고리를 3열 격자 항목으로 보여주고 선택된 항목을 표시한다', async () => {
    await setup().view;

    for (const name of OPTIONS) {
      expect(StyleSheet.flatten(screen.getByLabelText(`${name} 카테고리 선택`).props.style).width).toBe('31.5%');
    }
    expect(screen.getByLabelText('식비 카테고리 선택').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByLabelText('교통 카테고리 선택').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('기본 카테고리는 아이콘을, 기본 목록에 없는 카테고리는 이니셜 배지를 보여준다', async () => {
    await setup().view;

    expect(screen.getByTestId('category-icon-expense_food', hidden)).toBeTruthy();
    expect(screen.getByTestId('category-icon-expense_transport', hidden)).toBeTruthy();
    expect(screen.getAllByTestId('category-badge', hidden)).toHaveLength(1);
    // '펫'은 배지 안의 이니셜과 항목 이름 두 곳에 나온다.
    expect(screen.getAllByText('펫', hidden)).toHaveLength(2);
  });

  it('항목을 누르면 onSelect에 이름을 넘기고 닫는다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('교통 카테고리 선택'));

    expect(onSelect).toHaveBeenCalledWith('교통');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('배경을 누르면 선택 없이 닫힌다', async () => {
    const { onSelect, onClose, view } = setup();
    await view;

    await fireEvent.press(screen.getByLabelText('카테고리 선택 닫기'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
