import { render, screen } from '@testing-library/react-native';
import { CategoryIcon } from '@/components/CategoryIcon';

// 꾸밈용이라 스크린 리더에서 숨겨 두었으므로 숨김 요소도 조회한다.
const hidden = { includeHiddenElements: true };

describe('CategoryIcon', () => {
  it('기본 카테고리는 해당 SVG 아이콘을 보여준다', async () => {
    await render(<CategoryIcon name="식비" type="expense" />);

    expect(screen.getByTestId('category-icon-expense_food', hidden)).toBeTruthy();
    expect(screen.queryByTestId('category-badge', hidden)).toBeNull();
  });

  it('유형에 맞는 아이콘을 고른다 (수입 급여)', async () => {
    await render(<CategoryIcon name="급여" type="income" />);

    expect(screen.getByTestId('category-icon-income_salary', hidden)).toBeTruthy();
  });

  it('기본 목록에 없는 카테고리는 첫 글자 이니셜 배지를 보여준다', async () => {
    await render(<CategoryIcon name="  여행" />);

    expect(screen.getByTestId('category-badge', hidden)).toBeTruthy();
    expect(screen.getByText('여', hidden)).toBeTruthy();
  });

  it('유형이 맞지 않으면 이니셜 배지가 된다 (지출에서 급여)', async () => {
    await render(<CategoryIcon name="급여" type="expense" />);

    expect(screen.getByTestId('category-badge', hidden)).toBeTruthy();
  });

  it('이름이 비어 있어도 깨지지 않는다', async () => {
    await render(<CategoryIcon name="" />);

    expect(screen.getByText('?', hidden)).toBeTruthy();
  });
});
