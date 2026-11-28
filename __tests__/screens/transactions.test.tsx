import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';
import TransactionsScreen from '@/src/app/(tabs)/transactions';
import { initializeDatabase } from '@/lib/database';
import { currentMonth, shiftMonth, yearOf } from '@/lib/month';
import { addTransaction, listTransactions } from '@/lib/repositories';
import { clearAllTables } from '@/lib/testing/resetTables';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

beforeAll(initializeDatabase);
beforeEach(clearAllTables);
afterEach(() => jest.restoreAllMocks());

describe('내역 화면', () => {
  // 화면은 기본으로 이번 달 내역만 보여 주므로 날짜를 이번 달 기준으로 만든다.
  const month = currentMonth();
  const openAdd = async () => fireEvent.press(await screen.findByLabelText('내역 추가'));
  const form = () => within(screen.getByTestId('transaction-form'));

  it('+ 버튼으로 모달을 열어 지출을 저장하면 모달이 닫히고 목록에 나타난다', async () => {
    await render(<TransactionsScreen />);
    expect(screen.queryByPlaceholderText('금액')).toBeNull();

    await openAdd();
    expect(screen.getByText('내역 추가')).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('금액'), '12,000');
    await fireEvent.changeText(screen.getByPlaceholderText('카테고리'), '식비');
    await fireEvent.changeText(screen.getByPlaceholderText('날짜 (YYYY-MM-DD)'), `${month}-10`);
    await fireEvent.press(screen.getByText('저장'));

    expect(await screen.findByText(`${month}-10`)).toBeTruthy();
    expect(screen.getByText('-12,000원')).toBeTruthy();
    expect(screen.queryByPlaceholderText('금액')).toBeNull();
    const [saved] = await listTransactions();
    expect(saved).toMatchObject({ amount: 12000, type: 'expense', category: '식비' });
  });

  it('모달을 닫으면 아무것도 저장하지 않고, 다시 열면 빈 폼이다', async () => {
    await render(<TransactionsScreen />);

    await openAdd();
    await fireEvent.changeText(screen.getByPlaceholderText('금액'), '9,000');
    await fireEvent.press(screen.getByLabelText('닫기'));
    expect(screen.queryByPlaceholderText('금액')).toBeNull();
    expect(await listTransactions()).toHaveLength(0);

    await openAdd();
    expect(screen.getByPlaceholderText('금액').props.value).toBe('');
  });

  it('금액이 비어 있으면 저장하지 않고 오류 Alert를 띄우며 모달은 열려 있다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await openAdd();
    await fireEvent.press(screen.getByText('저장'));

    expect(alert).toHaveBeenCalledWith('입력을 확인해 주세요', expect.stringContaining('금액'));
    expect(await listTransactions()).toHaveLength(0);
    expect(screen.getByPlaceholderText('금액')).toBeTruthy();
  });

  it('항목을 누르면 값이 채워진 수정 모달이 열리고, 수정하면 반영되며 삭제 버튼이 보인다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);

    // 카테고리 이름은 필터 칩에도 있으므로 목록 항목에만 있는 날짜 텍스트를 누른다
    await fireEvent.press(await screen.findByText(`${month}-03`));
    expect(screen.getByText('내역 수정')).toBeTruthy();
    expect(screen.getByPlaceholderText('금액').props.value).toBe('5000');
    expect(screen.getByText('삭제')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('금액'), '7000');
    await fireEvent.press(screen.getByText('수정 완료'));

    expect(await screen.findByText('-7,000원')).toBeTruthy();
    expect(screen.queryByText('내역 수정')).toBeNull();
    expect((await listTransactions())[0].amount).toBe(7000);
  });

  it('추가 모달에는 삭제 버튼이 없다', async () => {
    await render(<TransactionsScreen />);

    await openAdd();

    expect(screen.queryByText('삭제')).toBeNull();
  });

  it('수정 모달의 삭제는 확인 Alert에서 삭제를 눌러야 실행되고 모달이 닫힌다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await fireEvent.press(await screen.findByText(`${month}-03`));
    await fireEvent.press(screen.getByText('삭제'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(await listTransactions()).toHaveLength(1);

    const buttons = alert.mock.calls[0][2] ?? [];
    await buttons.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listTransactions()).toHaveLength(0));
    expect(await screen.findByText('해당 달에 수입•지출 내역이 없습니다.')).toBeTruthy();
    expect(screen.queryByText('내역 수정')).toBeNull();
  });

  it('항목을 길게 누르면 삭제 확인 Alert가 뜨고 확인하면 지워진다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await fireEvent(await screen.findByText(`${month}-03`), 'longPress');
    expect(alert).toHaveBeenCalledTimes(1);
    expect(await listTransactions()).toHaveLength(1);

    const buttons = alert.mock.calls[0][2] ?? [];
    await buttons.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listTransactions()).toHaveLength(0));
  });

  it('유형 필터로 지출만 볼 수 있다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await addTransaction({ amount: 2000000, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await render(<TransactionsScreen />);
    expect(await screen.findByText(`${month}-01`)).toBeTruthy();

    // 모달이 닫혀 있으므로 '지출'은 필터 칩 하나뿐이다
    await fireEvent.press(screen.getByText('지출'));

    await waitFor(() => expect(screen.queryByText(`${month}-01`)).toBeNull());
    expect(screen.getByText(`${month}-03`)).toBeTruthy();
  });

  it('기본 카테고리 칩을 누르면 카테고리 입력창에 채워지고, 수입으로 바꾸면 수입 카테고리가 나온다', async () => {
    await render(<TransactionsScreen />);
    await openAdd();

    await fireEvent.press(screen.getByLabelText('식비 카테고리 선택'));
    expect(screen.getByPlaceholderText('카테고리').props.value).toBe('식비');
    expect(screen.queryByLabelText('급여 카테고리 선택')).toBeNull();

    // '수입'은 모달의 토글과 목록 필터 칩에 모두 있어 모달 안에서 찾는다.
    await fireEvent.press(form().getByText('수입'));
    await fireEvent.press(screen.getByLabelText('급여 카테고리 선택'));
    expect(screen.getByPlaceholderText('카테고리').props.value).toBe('급여');
    expect(screen.queryByLabelText('식비 카테고리 선택')).toBeNull();
  });

  it('칩으로 고른 카테고리로 저장하면 목록에 기본 아이콘이, 직접 입력한 카테고리는 이니셜 배지가 붙는다', async () => {
    await render(<TransactionsScreen />);
    const hidden = { includeHiddenElements: true };

    await openAdd();
    await fireEvent.press(screen.getByLabelText('카페·간식 카테고리 선택'));
    await fireEvent.changeText(screen.getByPlaceholderText('금액'), '4,800');
    await fireEvent.changeText(screen.getByPlaceholderText('날짜 (YYYY-MM-DD)'), `${month}-10`);
    await fireEvent.press(screen.getByText('저장'));
    await screen.findByText(`${month}-10`);

    await openAdd();
    await fireEvent.changeText(screen.getByPlaceholderText('카테고리'), '펫');
    await fireEvent.changeText(screen.getByPlaceholderText('금액'), '30,000');
    await fireEvent.changeText(screen.getByPlaceholderText('날짜 (YYYY-MM-DD)'), `${month}-11`);
    await fireEvent.press(screen.getByText('저장'));
    await screen.findByText(`${month}-11`);

    const saved = await listTransactions();
    expect(saved.map((t) => t.category).sort()).toEqual(['카페·간식', '펫']);
    // 모달이 닫혀 있으므로 목록 항목의 아이콘만 남는다.
    expect(screen.getAllByTestId('category-icon-expense_cafe', hidden)).toHaveLength(1);
    expect(screen.getAllByTestId('category-badge', hidden).length).toBeGreaterThanOrEqual(1);
  });

  it('기본으로 이번 달 내역만 보여주고, 이전 달로 이동하면 그 달 내역이 보인다', async () => {
    const previous = shiftMonth(month, -1);
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await addTransaction({ amount: 7000, type: 'expense', category: '식비', occurredAt: `${previous}-20` });
    await render(<TransactionsScreen />);

    expect(await screen.findByText(`${month}-03`)).toBeTruthy();
    expect(screen.queryByText(`${previous}-20`)).toBeNull();
    expect(screen.getByText(`${month.replace('-', '년 ')}월`)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('이전 달'));

    expect(await screen.findByText(`${previous}-20`)).toBeTruthy();
    expect(screen.queryByText(`${month}-03`)).toBeNull();
    expect(screen.queryByText('이번 달로 이동')).toBeNull();

    await fireEvent.press(screen.getByLabelText('다음 달'));
    expect(await screen.findByText(`${month}-03`)).toBeTruthy();
  });

  it('월 제목을 누르면 월 선택 시트가 열리고, 이전 달을 고르면 그 달 내역이 보이며 기록이 있는 달에 점이 표시된다', async () => {
    const previous = shiftMonth(month, -1);
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await addTransaction({ amount: 7000, type: 'expense', category: '식비', occurredAt: `${previous}-20` });
    await render(<TransactionsScreen />);
    await screen.findByText(`${month}-03`);
    expect(screen.queryByTestId('month-picker')).toBeNull();

    await fireEvent.press(screen.getByLabelText('월 선택 열기'));
    expect(screen.getByTestId('month-picker')).toBeTruthy();
    expect(screen.getByTestId(`month-dot-${month}`)).toBeTruthy();

    // 이전 달이 다른 연도(1월)이면 연도를 먼저 넘긴다.
    if (yearOf(previous) !== yearOf(month)) await fireEvent.press(screen.getByLabelText('이전 연도'));
    await fireEvent.press(screen.getByLabelText(`${yearOf(previous)}년 ${Number(previous.slice(5))}월`));

    expect(await screen.findByText(`${previous}-20`)).toBeTruthy();
    expect(screen.queryByText(`${month}-03`)).toBeNull();
    expect(screen.getByText(`${previous.replace('-', '년 ')}월`)).toBeTruthy();
    expect(screen.queryByTestId('month-picker')).toBeNull();
  });

  it('월 제목 아래에 눌러서 고를 수 있다는 은은한 선이 글자와 간격을 두고 있다', async () => {
    await render(<TransactionsScreen />);

    const style = StyleSheet.flatten(screen.getByLabelText('월 선택 열기').props.style);

    expect(style.borderBottomWidth).toBeGreaterThan(0);
    expect(style.paddingBottom).toBeGreaterThan(0);
  });

  it('이번 달에서는 다음 달로 이동할 수 없다', async () => {
    await render(<TransactionsScreen />);

    await fireEvent.press(screen.getByLabelText('다음 달'));

    expect(screen.getByText(`${month.replace('-', '년 ')}월`)).toBeTruthy();
  });

  it('월 필터에는 전체 칩이 없고 유형 필터의 전체만 있다', async () => {
    await render(<TransactionsScreen />);

    expect(screen.getAllByText('전체')).toHaveLength(1);
    expect(screen.queryByText('전체 기간')).toBeNull();
  });

  it('빈 상태 문구는 가운데 정렬이고 필터와 간격을 둔다', async () => {
    await render(<TransactionsScreen />);

    const style = StyleSheet.flatten((await screen.findByText('해당 달에 수입•지출 내역이 없습니다.')).props.style);
    expect(style).toMatchObject({ textAlign: 'center' });
    expect(style.marginTop).toBeGreaterThan(0);
  });

  it('해당 달에 내역이 없으면 안내 문구를 보여준다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03` });
    await render(<TransactionsScreen />);
    await screen.findByText(`${month}-03`);

    await fireEvent.press(screen.getByLabelText('이전 달'));

    expect(await screen.findByText('해당 달에 수입•지출 내역이 없습니다.')).toBeTruthy();
  });

  describe('카테고리 필터', () => {
    const chipLabels = () =>
      within(screen.getByTestId('category-filter')).getAllByText(/.+/).map((node) => node.props.children as string);

    async function seed() {
      for (const [category, type] of [['기타', 'expense'], ['펫', 'expense'], ['교통', 'expense'], ['식비', 'expense'], ['용돈', 'income'], ['급여', 'income']] as const) {
        await addTransaction({ amount: 1000, type, category, occurredAt: `${month}-05` });
      }
    }

    it('전체일 때는 지출·수입 카테고리가 기본 목록 순서로 나오고 직접 입력한 카테고리는 뒤에 온다', async () => {
      await seed();
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('펫'));

      expect(chipLabels()).toEqual(['모든 카테고리', '식비', '교통', '기타', '급여', '용돈', '펫']);
    });

    it('지출을 고르면 지출 카테고리만, 수입을 고르면 수입 카테고리만 보인다', async () => {
      await seed();
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('펫'));

      // 유형 필터 칩의 '지출'은 모달이 닫혀 있어 하나뿐이다.
      await fireEvent.press(screen.getByText('지출'));
      await waitFor(() => expect(chipLabels()).not.toContain('급여'));
      expect(chipLabels()).toEqual(['모든 카테고리', '식비', '교통', '기타', '펫']);

      await fireEvent.press(screen.getByText('수입'));
      await waitFor(() => expect(chipLabels()).not.toContain('식비'));
      expect(chipLabels()).toEqual(['모든 카테고리', '급여', '용돈']);
    });

    it('여러 카테고리를 함께 선택해 볼 수 있고, 다시 누르면 해제되며 모든 카테고리를 누르면 선택이 풀린다', async () => {
      await addTransaction({ amount: 1111, type: 'expense', category: '식비', occurredAt: `${month}-05` });
      await addTransaction({ amount: 2222, type: 'expense', category: '교통', occurredAt: `${month}-06` });
      await addTransaction({ amount: 3333, type: 'expense', category: '쇼핑', occurredAt: `${month}-07` });
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('쇼핑'));
      const chip = (name: string) => within(screen.getByTestId('category-filter')).getByText(name);

      await fireEvent.press(chip('식비'));
      await fireEvent.press(chip('교통'));

      await waitFor(() => expect(screen.queryByText('-3,333원')).toBeNull());
      expect(screen.getByText('-1,111원')).toBeTruthy();
      expect(screen.getByText('-2,222원')).toBeTruthy();

      await fireEvent.press(chip('식비'));
      await waitFor(() => expect(screen.queryByText('-1,111원')).toBeNull());
      expect(screen.getByText('-2,222원')).toBeTruthy();

      await fireEvent.press(chip('모든 카테고리'));
      expect(await screen.findByText('-3,333원')).toBeTruthy();
      expect(screen.getByText('-1,111원')).toBeTruthy();
    });

    it('내역에 쓰지 않은 기본 카테고리는 보이지 않는다', async () => {
      await addTransaction({ amount: 1000, type: 'expense', category: '식비', occurredAt: `${month}-05` });
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('식비'));

      expect(chipLabels()).toEqual(['모든 카테고리', '식비']);
    });

    it('유형을 바꾸면 이전 유형에서 고른 카테고리 선택이 풀린다', async () => {
      await seed();
      await render(<TransactionsScreen />);
      await waitFor(() => expect(chipLabels()).toContain('급여'));

      // 목록 항목과 이름이 겹치지 않도록 칩 영역 안에서 누른다.
      await fireEvent.press(within(screen.getByTestId('category-filter')).getByText('급여'));
      await waitFor(() => expect(screen.queryByText('-1,000원')).toBeNull());

      await fireEvent.press(screen.getByText('지출'));

      // 선택이 풀려서 지출 내역 전체가 다시 보인다.
      await waitFor(() => expect(screen.getAllByText('-1,000원')).toHaveLength(4));
    });
  });
});
