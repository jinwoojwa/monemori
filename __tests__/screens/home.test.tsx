import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';
import { initializeDatabase } from '@/lib/database';
import { currentMonth } from '@/lib/month';
import { addTransaction, setMonthlyBudget } from '@/lib/repositories';
import { clearAllTables } from '@/lib/testing/resetTables';
import HomeScreen from '@/src/app/(tabs)/index';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
  router: { push: (path: string) => mockPush(path) },
}));

beforeAll(initializeDatabase);
beforeEach(async () => {
  mockPush.mockClear();
  await clearAllTables();
});

describe('홈 화면', () => {
  it('이번 달 수입·지출 카드를 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await addTransaction({ amount: 12000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await render(<HomeScreen />);

    expect(await screen.findByText('3,000,000원')).toBeTruthy();
    expect(screen.getByText('수입')).toBeTruthy();
    expect(screen.getByText('지출')).toBeTruthy();
    expect(screen.getAllByText('12,000원').length).toBeGreaterThan(0);
  });

  it('1억 이상 금액은 카드에서 억 단위로 줄여 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 123456789, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await addTransaction({ amount: 30000, type: 'expense', category: '식비', occurredAt: `${month}-02` });
    await render(<HomeScreen />);

    // 수입 카드와 잔액 카드(123,426,789원)가 모두 1.2억원이고, 최근 내역은 전체 금액을 보여준다.
    expect(await screen.findAllByText('1.2억원')).toHaveLength(2);
    expect(screen.getByText('+123,456,789원')).toBeTruthy();
  });

  it('이번 달 잔액을 요약 섹션에 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await addTransaction({ amount: 12000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await render(<HomeScreen />);

    expect(await screen.findByText('2,988,000원')).toBeTruthy();
  });

  it('요약 제목과 최근 내역 제목의 글자 크기가 같다', async () => {
    await render(<HomeScreen />);

    const size = (text: string | RegExp) => StyleSheet.flatten(screen.getByText(text).props.style).fontSize;
    expect(await screen.findByText(/월 요약$/)).toBeTruthy();
    expect(size(/월 요약$/)).toBe(size('최근 내역'));
  });

  it('최근 내역을 최신순 5건까지만 보여주고 수입·지출 부호를 구분한다', async () => {
    const month = currentMonth();
    for (let day = 1; day <= 6; day++) {
      await addTransaction({ amount: day * 1000, type: 'expense', category: `카테고리${day}`, occurredAt: `${month}-0${day}` });
    }
    await addTransaction({ amount: 777000, type: 'income', category: '용돈', memo: '생일', occurredAt: `${month}-07` });
    await render(<HomeScreen />);

    expect(await screen.findByText('용돈')).toBeTruthy();
    expect(screen.getByText('+777,000원')).toBeTruthy();
    expect(screen.getByText(`${month}-07 · 생일`)).toBeTruthy();
    expect(screen.getByText('-6,000원')).toBeTruthy();
    expect(screen.getByText('카테고리3')).toBeTruthy();
    expect(screen.queryByText('카테고리2')).toBeNull();
  });

  it('최근 내역에 카테고리 아이콘을 붙이고, 기본 목록에 없는 카테고리는 이니셜 배지를 붙인다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 8000, type: 'expense', category: '식비', occurredAt: `${month}-02` });
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: `${month}-03` });
    await addTransaction({ amount: 30000, type: 'expense', category: '펫', occurredAt: `${month}-04` });
    await render(<HomeScreen />);
    const hidden = { includeHiddenElements: true };

    await screen.findByText('펫');
    expect(screen.getByTestId('category-icon-expense_food', hidden)).toBeTruthy();
    expect(screen.getByTestId('category-icon-income_salary', hidden)).toBeTruthy();
    expect(screen.getAllByTestId('category-badge', hidden)).toHaveLength(1);
  });

  it('최근 내역에는 만족도 표정을 표시하지 않는다 (내역 탭에서만 보인다)', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 20000, type: 'expense', category: '식비', occurredAt: `${month}-02`, satisfaction: 1 });
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: `${month}-03`, satisfaction: 3 });
    await addTransaction({ amount: 3000, type: 'expense', category: '쇼핑', occurredAt: `${month}-04`, satisfaction: 2 });
    await render(<HomeScreen />);
    const hidden = { includeHiddenElements: true };

    await screen.findByText('쇼핑');
    for (const value of [1, 2, 3]) expect(screen.queryByTestId(`satisfaction-${value}`, hidden)).toBeNull();
  });

  it('최근 내역에서 수입 금액만 색을 입히고 지출은 본문색을 유지한다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: `${month}-02` });
    await addTransaction({ amount: 12000, type: 'expense', category: '식비', occurredAt: `${month}-03` });
    await render(<HomeScreen />);

    const color = async (text: string) => StyleSheet.flatten((await screen.findByText(text)).props.style).color;
    expect(await color('+3,000,000원')).toBe(colors.incomeText);
    expect(await color('-12,000원')).toBe(colors.text);
  });

  it('내역이 없으면 안내 문구를 보여준다', async () => {
    await render(<HomeScreen />);

    expect(await screen.findByText('아직 내역이 없어요. 내역 탭에서 추가해 보세요.')).toBeTruthy();
  });

  it('전체 보기를 누르면 내역 탭으로 이동한다', async () => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByText('전체 보기'));

    expect(mockPush).toHaveBeenCalledWith('/transactions');
  });

  it('홈에는 예산 도넛과 예산 설정 버튼이 없다', async () => {
    await setMonthlyBudget(100000);
    await render(<HomeScreen />);

    await screen.findByText('이번 달 잔액');
    expect(screen.queryByLabelText('예산 미설정')).toBeNull();
    expect(screen.queryByText('예산 설정')).toBeNull();
    expect(screen.queryByText('예산 수정')).toBeNull();
    expect(screen.queryByText('0%')).toBeNull();
  });
});
