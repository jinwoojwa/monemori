import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import TransactionsScreen from '@/src/app/(tabs)/transactions';
import { initializeDatabase } from '@/lib/database';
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
  it('금액을 입력해 지출을 저장하면 목록에 나타난다', async () => {
    await render(<TransactionsScreen />);

    await fireEvent.changeText(screen.getByPlaceholderText('금액'), '12,000');
    await fireEvent.changeText(screen.getByPlaceholderText('카테고리'), '식비');
    await fireEvent.changeText(screen.getByPlaceholderText('날짜 (YYYY-MM-DD)'), '2026-11-10');
    await fireEvent.press(screen.getByText('저장'));

    expect(await screen.findByText('2026-11-10')).toBeTruthy();
    expect(screen.getByText('-12,000원')).toBeTruthy();
    const [saved] = await listTransactions();
    expect(saved).toMatchObject({ amount: 12000, type: 'expense', category: '식비' });
  });

  it('금액이 비어 있으면 저장하지 않고 오류 Alert를 띄운다', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await fireEvent.press(screen.getByText('저장'));

    expect(alert).toHaveBeenCalledWith('입력을 확인해 주세요', expect.stringContaining('금액'));
    expect(await listTransactions()).toHaveLength(0);
  });

  it('항목을 눌러 수정하면 값이 반영되고 취소하면 원래대로 돌아간다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: '2026-11-03' });
    await render(<TransactionsScreen />);

    // 카테고리 이름은 필터 칩에도 있으므로 목록 항목에만 있는 날짜 텍스트를 누른다
    await fireEvent.press(await screen.findByText('2026-11-03'));
    expect(screen.getByText('내역 수정')).toBeTruthy();
    expect(screen.getByPlaceholderText('금액').props.value).toBe('5000');

    await fireEvent.changeText(screen.getByPlaceholderText('금액'), '7000');
    await fireEvent.press(screen.getByText('수정 완료'));

    expect(await screen.findByText('-7,000원')).toBeTruthy();
    expect(screen.getByText('수입 · 지출 기록')).toBeTruthy();
    expect((await listTransactions())[0].amount).toBe(7000);
  });

  it('삭제는 확인 Alert에서 삭제를 눌러야 실행된다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: '2026-11-03' });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<TransactionsScreen />);

    await fireEvent.press(await screen.findByText('삭제'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(await listTransactions()).toHaveLength(1);

    const buttons = alert.mock.calls[0][2] ?? [];
    await buttons.find((b) => b.text === '삭제')?.onPress?.();

    await waitFor(async () => expect(await listTransactions()).toHaveLength(0));
    expect(await screen.findByText('조건에 맞는 기록이 없습니다.')).toBeTruthy();
  });

  it('유형 필터로 지출만 볼 수 있다', async () => {
    await addTransaction({ amount: 5000, type: 'expense', category: '교통', occurredAt: '2026-11-03' });
    await addTransaction({ amount: 2000000, type: 'income', category: '급여', occurredAt: '2026-11-01' });
    await render(<TransactionsScreen />);
    expect(await screen.findByText('2026-11-01')).toBeTruthy();

    // '지출'은 입력 폼 토글에도 있으므로 필터 칩(두 번째)을 누른다
    await fireEvent.press(screen.getAllByText('지출')[1]);

    await waitFor(() => expect(screen.queryByText('2026-11-01')).toBeNull());
    expect(screen.getByText('2026-11-03')).toBeTruthy();
  });
});
