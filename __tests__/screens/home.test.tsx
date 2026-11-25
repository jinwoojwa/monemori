import { fireEvent, render, screen } from '@testing-library/react-native';
import { initializeDatabase } from '@/lib/database';
import { currentMonth } from '@/lib/month';
import { addSubscription, addTransaction, getMonthlyBudget, setMonthlyBudget } from '@/lib/repositories';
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

  it('이번 달 잔액을 요약 섹션에 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await addTransaction({ amount: 12000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await render(<HomeScreen />);

    expect(await screen.findByText('2,988,000원')).toBeTruthy();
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

  it('내역이 없으면 안내 문구를 보여준다', async () => {
    await render(<HomeScreen />);

    expect(await screen.findByText('아직 내역이 없어요. 내역 탭에서 추가해 보세요.')).toBeTruthy();
  });

  it('전체 보기를 누르면 내역 탭으로 이동한다', async () => {
    await render(<HomeScreen />);

    await fireEvent.press(screen.getByText('전체 보기'));

    expect(mockPush).toHaveBeenCalledWith('/transactions');
  });

  it('예산이 없으면 미설정 안내와 설정 버튼을 보여준다', async () => {
    await render(<HomeScreen />);

    expect(await screen.findByText('예산 미설정')).toBeTruthy();
    expect(screen.getByText('예산 설정')).toBeTruthy();
  });

  it('예산 소진율을 구독 고정비를 포함한 지출로 계산한다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 150000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await addSubscription({ name: '넷플릭스', amount: 50000, billingDay: 5 });
    await setMonthlyBudget(500000);
    await render(<HomeScreen />);

    expect(await screen.findByText('40%')).toBeTruthy();
    expect(screen.getByText('300,000원 남음')).toBeTruthy();
  });

  it('예산을 넘기면 퍼센트가 100을 넘고 초과 금액을 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 150000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await setMonthlyBudget(100000);
    await render(<HomeScreen />);

    expect(await screen.findByText('150%')).toBeTruthy();
    expect(screen.getByText('50,000원 초과')).toBeTruthy();
  });

  it('예산을 입력해 저장하면 DB에 저장되고 도넛이 갱신된다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 25000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await render(<HomeScreen />);

    await fireEvent.press(await screen.findByText('예산 설정'));
    await fireEvent.changeText(screen.getByPlaceholderText('월 예산 (원)'), '100,000');
    await fireEvent.press(screen.getByText('저장'));

    expect(await screen.findByText('25%')).toBeTruthy();
    expect(await getMonthlyBudget()).toBe(100000);
    expect(screen.getByText('예산 수정')).toBeTruthy();
  });

  it('잘못된 예산은 오류를 보여주고 저장하지 않는다', async () => {
    await render(<HomeScreen />);

    await fireEvent.press(await screen.findByText('예산 설정'));
    await fireEvent.changeText(screen.getByPlaceholderText('월 예산 (원)'), '0');
    await fireEvent.press(screen.getByText('저장'));

    expect(await screen.findByText('예산은 1원 이상의 정수로 입력해 주세요.')).toBeTruthy();
    expect(await getMonthlyBudget()).toBeNull();
  });
});
