import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, StyleSheet } from 'react-native';
import { pickAndImportBackupCsv } from '@/lib/importCsv';
import ReportsScreen from '@/src/app/(tabs)/reports';
import { initializeDatabase } from '@/lib/database';
import { currentMonth, formatMonthLabel, shiftMonth, yearOf } from '@/lib/month';
import { addSubscription, addTransaction, getMonthlyBudget, setMonthlyBudget } from '@/lib/repositories';
import { clearAllTables } from '@/lib/testing/resetTables';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('@/lib/testing/fakeSqlite').createFakeDatabase(),
}));
jest.mock('@/lib/importCsv', () => ({ pickAndImportBackupCsv: jest.fn() }));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));

beforeAll(initializeDatabase);
beforeEach(clearAllTables);

const mockImport = pickAndImportBackupCsv as jest.MockedFunction<typeof pickAndImportBackupCsv>;
const title = (month: string) => `${formatMonthLabel(month)} 리포트`;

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

  it('제목을 누르면 월 선택 시트가 열리고, 이전 달을 고르면 그 달 리포트로 바뀐다', async () => {
    const month = currentMonth();
    const previous = shiftMonth(month, -1);
    await addTransaction({ amount: 5000, type: 'expense', category: '식비', occurredAt: `${previous}-10` });
    await render(<ReportsScreen />);
    expect(screen.queryByTestId('month-picker')).toBeNull();

    await fireEvent.press(await screen.findByLabelText('월 선택 열기'));
    expect(screen.getByTestId('month-picker')).toBeTruthy();
    if (yearOf(previous) !== yearOf(month)) await fireEvent.press(screen.getByLabelText('이전 연도'));
    expect(screen.getByTestId(`month-dot-${previous}`)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(`${yearOf(previous)}년 ${Number(previous.slice(5))}월`));

    expect(await screen.findByText(title(previous))).toBeTruthy();
    expect(screen.queryByTestId('month-picker')).toBeNull();
  });

  it('월 제목 아래에 눌러서 고를 수 있다는 은은한 선이 글자와 간격을 두고 있다', async () => {
    await render(<ReportsScreen />);

    const style = StyleSheet.flatten((await screen.findByLabelText('월 선택 열기')).props.style);

    expect(style.borderBottomWidth).toBeGreaterThan(0);
    expect(style.paddingBottom).toBeGreaterThan(0);
  });

  it('이번 달에서는 다음 달로 이동할 수 없다', async () => {
    const month = currentMonth();
    await render(<ReportsScreen />);

    await fireEvent.press(screen.getByLabelText('다음 달'));

    expect(screen.getByText(title(month))).toBeTruthy();
    expect(screen.queryByText(title(shiftMonth(month, 1)))).toBeNull();
  });

  it('이번 달에는 다음 달 예상 고정지출를 보여주고 과거 달에서는 숨긴다', async () => {
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await render(<ReportsScreen />);

    expect(await screen.findByText('다음 달 예상 고정지출')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('이전 달'));
    expect(screen.queryByText('다음 달 예상 고정지출')).toBeNull();
  });

  it('내역이 없는 달은 빈 상태 문구를 보여준다', async () => {
    await render(<ReportsScreen />);
    expect(await screen.findByText('이 달의 지출 내역이 없습니다.')).toBeTruthy();
  });

  it('백업 영역에 내보내기 두 가지와 한 파일로 담긴다는 안내가 있다', async () => {
    await render(<ReportsScreen />);

    expect(await screen.findByText('전체 백업')).toBeTruthy();
    expect(screen.getByText(/한 CSV 파일로 공유합니다/)).toBeTruthy();
    expect(screen.getByText(/해지한 고정지출까지 담습니다/)).toBeTruthy();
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
        return { status: 'done', imported: 1, skipped: 2, subscriptionsImported: 0, subscriptionsSkipped: 0 };
      });
      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).toHaveBeenCalledWith('가져오기 완료', '1건을 추가했습니다. 이미 있는 2건은 건너뛰었습니다.');
      expect(await screen.findByText('가져온항목')).toBeTruthy();
    });

    it('고정지출도 함께 가져오면 내역과 고정지출 개수를 나눠 알린다', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<ReportsScreen />);
      mockImport.mockResolvedValueOnce({ status: 'done', imported: 3, skipped: 2, subscriptionsImported: 4, subscriptionsSkipped: 1 });

      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).toHaveBeenCalledWith('가져오기 완료', '내역 3건, 고정지출 4개를 추가했습니다. 이미 있는 내역 2건, 고정지출 1개는 건너뛰었습니다.');
    });

    it('건너뛴 것이 고정지출뿐이거나 없으면 있는 것만 알린다', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<ReportsScreen />);
      mockImport.mockResolvedValueOnce({ status: 'done', imported: 0, skipped: 0, subscriptionsImported: 2, subscriptionsSkipped: 1 });
      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));
      mockImport.mockResolvedValueOnce({ status: 'done', imported: 1, skipped: 0, subscriptionsImported: 2, subscriptionsSkipped: 0 });
      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).toHaveBeenNthCalledWith(1, '가져오기 완료', '내역 0건, 고정지출 2개를 추가했습니다. 이미 있는 고정지출 1개는 건너뛰었습니다.');
      expect(alert).toHaveBeenNthCalledWith(2, '가져오기 완료', '내역 1건, 고정지출 2개를 추가했습니다.');
    });

    it('형식 오류는 내용과 함께 아무것도 가져오지 않았다고 알린다', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await render(<ReportsScreen />);
      mockImport.mockResolvedValueOnce({ status: 'invalid', errors: ['3행: 금액은 1원 이상의 정수여야 합니다.'] });

      await fireEvent.press(screen.getByText('CSV 파일에서 가져오기'));

      expect(alert).toHaveBeenCalledWith('가져오지 못했습니다', expect.stringContaining('3행: 금액'));
      expect(alert).toHaveBeenCalledWith('가져오지 못했습니다', expect.stringContaining('아무것도 가져오지 않았습니다'));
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
    expect(await screen.findByText('경조사·선물')).toBeTruthy();
    expect(alert).toHaveBeenCalledWith('샘플 데이터 추가', expect.stringContaining('고정지출 4건'));

    await fireEvent.press(screen.getByText('샘플 데이터 지우기'));
    await waitFor(() => expect(screen.queryByText('경조사·선물')).toBeNull());
    expect(screen.getByText('식비')).toBeTruthy();
    alert.mockRestore();
  });

  it('예산이 없으면 미설정 안내와 설정 버튼을 보여준다', async () => {
    await render(<ReportsScreen />);

    expect(await screen.findByLabelText('예산 미설정')).toBeTruthy();
    expect(screen.getByText('예산 설정')).toBeTruthy();
  });

  it('예산 소진율을 고정지출을 포함한 지출로 계산하고 남은 금액을 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 150000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await addSubscription({ name: '넷플릭스', amount: 50000, billingDay: 5 });
    await setMonthlyBudget(500000);
    await render(<ReportsScreen />);

    expect(await screen.findByText('40%')).toBeTruthy();
    expect(screen.getByLabelText('예산의 40퍼센트 사용')).toBeTruthy();
    expect(screen.getByText('예산 500,000원')).toBeTruthy();
    expect(screen.getByText('사용 200,000원')).toBeTruthy();
    expect(screen.getByText('300,000원 남음')).toBeTruthy();
  });

  it('예산을 넘기면 100%+와 초과 금액을 보여준다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 150000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await setMonthlyBudget(100000);
    await render(<ReportsScreen />);

    expect(await screen.findByText('100%+')).toBeTruthy();
    expect(screen.getByLabelText('예산 초과')).toBeTruthy();
    expect(screen.getByText('50,000원 초과')).toBeTruthy();
  });

  it('예산을 입력해 저장하면 DB에 저장되고 도넛이 갱신된다', async () => {
    const month = currentMonth();
    await addTransaction({ amount: 25000, type: 'expense', category: '식비', occurredAt: `${month}-06` });
    await render(<ReportsScreen />);

    await fireEvent.press(await screen.findByText('예산 설정'));
    await fireEvent.changeText(screen.getByPlaceholderText('월 예산 (원)'), '100,000');
    await fireEvent.press(screen.getByText('저장'));

    expect(await screen.findByText('25%')).toBeTruthy();
    expect(await getMonthlyBudget()).toBe(100000);
    expect(screen.getByText('예산 수정')).toBeTruthy();
  });

  it('잘못된 예산은 오류를 보여주고 저장하지 않는다', async () => {
    await render(<ReportsScreen />);

    await fireEvent.press(await screen.findByText('예산 설정'));
    await fireEvent.changeText(screen.getByPlaceholderText('월 예산 (원)'), '0');
    await fireEvent.press(screen.getByText('저장'));

    expect(await screen.findByText('예산은 1원 이상의 정수로 입력해 주세요.')).toBeTruthy();
    expect(await getMonthlyBudget()).toBeNull();
  });
});
