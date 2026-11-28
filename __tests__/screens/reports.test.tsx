import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { pickAndImportTransactionsCsv } from '@/lib/importCsv';
import ReportsScreen from '@/src/app/(tabs)/reports';
import { initializeDatabase } from '@/lib/database';
import { currentMonth, shiftMonth } from '@/lib/month';
import { addSubscription, addTransaction } from '@/lib/repositories';
import { clearAllTables } from '@/lib/testing/resetTables';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));
jest.mock('@/lib/importCsv', () => ({ pickAndImportTransactionsCsv: jest.fn() }));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

beforeAll(initializeDatabase);
beforeEach(clearAllTables);

const mockImport = pickAndImportTransactionsCsv as jest.MockedFunction<typeof pickAndImportTransactionsCsv>;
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

  describe('CSV 가져오기', () => {
    afterEach(() => jest.restoreAllMocks());

    it('성공하면 개수를 알리고 화면 데이터를 다시 불러온다', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<ReportsScreen />);
      expect(await screen.findByText('이 달의 지출 내역이 없습니다.')).toBeTruthy();

      const month = currentMonth();
      mockImport.mockImplementationOnce(async () => {
        await addTransaction({ amount: 8000, type: 'expense', category: '가져온항목', occurredAt: `${month}-02` });
        return { status: 'done', imported: 1, skipped: 2 };
      });
      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).toHaveBeenCalledWith('가져오기 완료', '1건을 추가했습니다. 이미 있는 2건은 건너뛰었습니다.');
      expect(await screen.findByText('가져온항목')).toBeTruthy();
    });

    it('형식 오류는 내용과 함께 아무것도 가져오지 않았다고 알린다', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<ReportsScreen />);
      mockImport.mockResolvedValueOnce({ status: 'invalid', errors: ['3행: 금액은 1원 이상의 정수여야 합니다.'] });

      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).toHaveBeenCalledWith('가져오지 못했습니다', expect.stringContaining('3행: 금액'));
      expect(alert).toHaveBeenCalledWith('가져오지 못했습니다', expect.stringContaining('아무 내역도 가져오지 않았습니다'));
    });

    it('취소하면 아무 알림도 띄우지 않는다', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<ReportsScreen />);
      mockImport.mockResolvedValueOnce({ status: 'canceled' });

      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).not.toHaveBeenCalled();
    });

    it('예외가 나면 오류 Alert를 띄운다', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<ReportsScreen />);
      mockImport.mockRejectedValueOnce(new Error('파일을 읽지 못했습니다'));

      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).toHaveBeenCalledWith('가져오지 못했습니다', '파일을 읽지 못했습니다');
    });
  });

  it('개발 모드에서 샘플 데이터를 넣으면 화면이 갱신되고 지우면 샘플만 사라진다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 5000, type: 'expense', category: '식비', memo: '진짜 점심', occurredAt: `${month}-01` });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await render(<ReportsScreen />);

    await fireEvent.press(await screen.findByText('샘플 데이터 넣기'));
    expect(await screen.findByText('경조사')).toBeTruthy();
    expect(alert).toHaveBeenCalledWith('샘플 데이터 추가', expect.stringContaining('구독 2건'));

    await fireEvent.press(screen.getByText('샘플 데이터 지우기'));
    await waitFor(() => expect(screen.queryByText('경조사')).toBeNull());
    expect(screen.getByText('식비')).toBeTruthy();
    alert.mockRestore();
  });
});
