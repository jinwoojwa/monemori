import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { colors } from '@/constants/theme';
import AnalysisScreen from '@/src/app/(tabs)/analysis';
import { initializeDatabase } from '@/lib/database';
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

// 오늘만 2026-11-20으로 고정한다(Date만 가짜로 바꾼다).
const NOW = new Date(2026, 10, 20);
beforeEach(() => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'performance', 'hrtime'],
  });
});
afterEach(() => jest.useRealTimers());

const expense = (amount: number, occurredAt: string, category = '식비') => addTransaction({ amount, type: 'expense', category, occurredAt });
const card = async () => within(await screen.findByTestId('analysis-summary'));

describe('분석 화면', () => {
  it('월 선택 바가 있고 기본은 이번 달이다', async () => {
    await render(<AnalysisScreen />);

    expect(await screen.findByText('2026년 11월')).toBeTruthy();
    expect(screen.getByLabelText('월 선택 열기')).toBeTruthy();
    expect(screen.getByLabelText('이전 달')).toBeTruthy();
  });

  it('이번 달 지출 합계·건수·하루 평균·월말 예상을 보여준다', async () => {
    await expense(100000, '2026-11-02');
    await expense(100000, '2026-11-10');
    await expense(200000, '2026-11-20');
    await render(<AnalysisScreen />);

    const summary = await card();
    expect(await summary.findByText('이번 달 지출')).toBeTruthy();
    expect(summary.getByText('400,000원')).toBeTruthy();
    expect(summary.getByText('3건')).toBeTruthy();
    expect(summary.getByText('20,000원')).toBeTruthy(); // 400,000 / 20일
    expect(summary.getByText('600,000원')).toBeTruthy(); // 월말 예상
    expect(summary.getByText('월말 예상')).toBeTruthy();
  });

  it('지난달 같은 날짜까지의 지출과 비교한 증감을 보여준다', async () => {
    await expense(150000, '2026-11-05');
    await expense(100000, '2026-10-05');
    await expense(900000, '2026-10-25'); // 오늘(20일) 시점에는 아직 없던 지난달 지출
    await render(<AnalysisScreen />);

    expect(await (await card()).findByText('지난달 이맘때 대비 ▲ 50% (+50,000원)')).toBeTruthy();
  });

  it('지출이 줄었으면 줄었다고 보여준다', async () => {
    await expense(60000, '2026-11-05');
    await expense(100000, '2026-10-05');
    await render(<AnalysisScreen />);

    expect(await (await card()).findByText('지난달 이맘때 대비 ▼ 40% (-40,000원)')).toBeTruthy();
  });

  it('지난달과 지출이 정확히 같으면 "지난달과 같아요"로 보여준다', async () => {
    await expense(100000, '2026-11-05');
    await expense(100000, '2026-10-05');
    await render(<AnalysisScreen />);

    expect(await (await card()).findByText('지난달과 같아요')).toBeTruthy();
    expect(screen.queryByText(/보다 같아요/)).toBeNull();
  });

  it('증감률이 0%로 반올림되면 "지난달과 거의 비슷해요"로 보여준다', async () => {
    await expense(100100, '2026-11-05');
    await expense(100000, '2026-10-05');
    await render(<AnalysisScreen />);

    expect(await (await card()).findByText('지난달과 거의 비슷해요')).toBeTruthy();
  });

  it('증감 문구는 한 줄로 줄여 보여주고, 길어도 한 줄을 유지한다', async () => {
    await expense(150000, '2026-11-05');
    await expense(100000, '2026-10-05');
    await render(<AnalysisScreen />);

    const line = await (await card()).findByText('지난달 이맘때 대비 ▲ 50% (+50,000원)');
    expect(line.props.numberOfLines).toBe(1);
    expect(line.props.adjustsFontSizeToFit).toBe(true);
    // 설명 문구를 줄였으므로 이전 문구("지난달 같은 날까지보다 … 늘었어요")에 있던 "늘었어요"는 더 이상 없다.
    expect(screen.queryByText(/늘었어요|줄었어요/)).toBeNull();
  });

  it('지출이 늘면 테라코타, 줄면 세이지색으로 값만 칠하고 설명은 보조색이다', async () => {
    await expense(150000, '2026-11-05');
    await expense(100000, '2026-10-05');
    await render(<AnalysisScreen />);

    const line = await (await card()).findByText('지난달 이맘때 대비 ▲ 50% (+50,000원)');
    const parts = (line.props.children as { props: { children: unknown; style: { color: string } } }[]).filter(Boolean);
    expect(parts[0].props.style.color).toBe(colors.textMuted);
    expect(parts[1].props.style.color).toBe(colors.expense);
  });

  it('지난달 지출 기록이 없으면 비교할 수 없다고 알려준다', async () => {
    await expense(60000, '2026-11-05');
    await render(<AnalysisScreen />);

    expect(await (await card()).findByText('지난달 지출 기록이 없어 비교할 수 없어요')).toBeTruthy();
  });

  it('고정지출이 있으면 포함한 금액을 따로 한 줄로 보여주고 요약은 내역 기준이다', async () => {
    await expense(100000, '2026-11-02');
    await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
    await addSubscription({ name: '휴대폰', amount: 55000, billingDay: 25, category: '통신' });
    await render(<AnalysisScreen />);

    const summary = await card();
    expect(await summary.findByText('고정지출 포함 시 172,000원')).toBeTruthy();
    // 큰 합계는 내역(기록) 기준이라 고정지출이 섞이지 않는다.
    expect(summary.getByText('100,000원', { exact: true })).toBeTruthy();
  });

  it('고정지출이 없으면 포함 문구를 보여주지 않는다', async () => {
    await expense(100000, '2026-11-02');
    await render(<AnalysisScreen />);

    await card();
    expect(screen.queryByText(/고정지출 포함 시/)).toBeNull();
  });

  it('이 달에 지출이 없으면 안내 문구를 보여주고 통계는 숨긴다', async () => {
    await render(<AnalysisScreen />);

    const summary = await card();
    expect(await summary.findByText('이 달에는 지출 내역이 없어요.')).toBeTruthy();
    expect(summary.queryByText('하루 평균')).toBeNull();
  });

  it('이전 달로 이동하면 그 달 기준으로 바뀌고 월말 예상은 없다', async () => {
    await expense(310000, '2026-10-05');
    await expense(100000, '2026-09-05');
    await render(<AnalysisScreen />);
    await screen.findByText('2026년 11월');

    await fireEvent.press(screen.getByLabelText('이전 달'));

    const summary = await card();
    expect(await summary.findByText('10월 지출')).toBeTruthy();
    expect(await summary.findByText('310,000원', { exact: true })).toBeTruthy();
    expect(summary.getByText('하루 평균')).toBeTruthy();
    expect(summary.getByText('10,000원')).toBeTruthy(); // 310,000 / 31일
    expect(summary.queryByText('월말 예상')).toBeNull();
    // 지난 달은 그 앞달 전체와 비교한다.
    expect(summary.getByText('지난달 대비 ▲ 210% (+210,000원)')).toBeTruthy();
  });

  it('이번 달에서는 다음 달로 이동할 수 없다', async () => {
    await render(<AnalysisScreen />);
    await screen.findByText('2026년 11월');

    await fireEvent.press(screen.getByLabelText('다음 달'));

    expect(screen.getByText('2026년 11월')).toBeTruthy();
  });

  it('월 선택 시트에서 월을 고를 수 있다', async () => {
    await expense(100000, '2026-09-05');
    await render(<AnalysisScreen />);
    await screen.findByText('2026년 11월');

    await fireEvent.press(screen.getByLabelText('월 선택 열기'));
    expect(screen.getByTestId('month-dot-2026-09')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('2026년 9월'));

    expect(await screen.findByText('2026년 9월')).toBeTruthy();
    expect(await (await card()).findByText('9월 지출')).toBeTruthy();
  });
});
