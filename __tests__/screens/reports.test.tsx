import { fireEvent, render, screen } from '@testing-library/react-native';
import ReportsScreen from '@/src/app/(tabs)/reports';
import { initializeDatabase } from '@/lib/database';
import { currentMonth, shiftMonth } from '@/lib/month';
import { addSubscription, addTransaction } from '@/lib/repositories';
import { clearAllTables } from '@/lib/testing/resetTables';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

beforeAll(initializeDatabase);
beforeEach(clearAllTables);

const title = (month: string) => `${month.replace('-', '년 ')}월 리포트`;

describe('리포트 화면', () => {
  it('이번 달 요약과 카테고리 집계를 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: `${month}-01` });
    await addTransaction({ amount: 30000, type: 'expense', category: '쇼핑', occurredAt: `${month}-05` });
    await addTransaction({ amount: 12000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await render(<ReportsScreen />);

    expect(await screen.findByText(title(month))).toBeTruthy();
    expect(await screen.findByText('쇼핑')).toBeTruthy();
    expect(screen.getByText('1건 · 71%')).toBeTruthy();
    expect(screen.getByText('2,958,000원')).toBeTruthy();
  });

  it('이전 달로 이동하면 제목이 바뀌고 이번 달로 이동 버튼이 나타난다', async () => {
    const month = currentMonth();
    await render(<ReportsScreen />);
    expect(screen.queryByText('이번 달로 이동')).toBeNull();

    await fireEvent.press(screen.getByLabelText('이전 달'));
    expect(await screen.findByText(title(shiftMonth(month, -1)))).toBeTruthy();

    await fireEvent.press(screen.getByText('이번 달로 이동'));
    expect(await screen.findByText(title(month))).toBeTruthy();
  });

  it('이번 달에서는 다음 달로 이동할 수 없다', async () => {
    const month = currentMonth();
    await render(<ReportsScreen />);

    await fireEvent.press(screen.getByLabelText('다음 달'));

    expect(screen.getByText(title(month))).toBeTruthy();
    expect(screen.queryByText(title(shiftMonth(month, 1)))).toBeNull();
  });

  it('이번 달에는 다음 달 예상 고정비를 보여주고 과거 달에서는 숨긴다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await render(<ReportsScreen />);

    expect(await screen.findByText('다음 달 예상 고정비')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('이전 달'));
    expect(screen.queryByText('다음 달 예상 고정비')).toBeNull();
  });

  it('내역이 없는 달은 빈 상태 문구를 보여준다', async () => {
    await render(<ReportsScreen />);
    expect(await screen.findByText('이 달의 지출 내역이 없습니다.')).toBeTruthy();
  });
});
