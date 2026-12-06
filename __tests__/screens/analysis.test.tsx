import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';
import AnalysisScreen from '@/src/app/(tabs)/analysis';
import { initializeDatabase } from '@/lib/database';
import { addSubscription, addTransaction, listTransactions } from '@/lib/repositories';
import { backdateSubscriptions, clearAllTables } from '@/lib/testing/resetTables';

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

const expense = (amount: number, occurredAt: string, category = '식비', satisfaction?: 1 | 2 | 3 | 4) =>
  addTransaction({ amount, type: 'expense', category, occurredAt, satisfaction });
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
    await backdateSubscriptions(); // 등록일이 실제 오늘(가짜 날짜보다 나중)이면 11월 집계에서 빠진다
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

  describe('만족도 카드', () => {
    const satisfactionCard = async () => within(await screen.findByTestId('analysis-satisfaction'));

    it('평가한 지출의 만족/보통/아쉬움 금액 비율 막대와 범례를 보여준다', async () => {
      await expense(40000, '2026-11-02', '쇼핑', 3);
      await expense(35000, '2026-11-03', '식비', 2);
      await expense(25000, '2026-11-04', '식비', 1);
      await render(<AnalysisScreen />);

      const card = await satisfactionCard();
      expect(await card.findByText('만족도')).toBeTruthy();
      expect(card.getByText('평가한 지출 3건 기준')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-3')).getByText('40%')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-2')).getByText('35%')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-1')).getByText('25%')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-1')).getByText('25,000원')).toBeTruthy();
      // 막대는 비율만큼 flex를 가진다.
      const flex = (level: number) => StyleSheet.flatten(card.getByTestId(`satisfaction-bar-${level}`, { includeHiddenElements: true }).props.style).flex;
      expect([flex(3), flex(2), flex(1)]).toEqual([40, 35, 25]);
    });

    it('어쩔 수 없는 지출은 비율에서 빼고 따로 한 줄로 알려준다', async () => {
      await expense(50000, '2026-11-02', '교통', 4);
      await expense(20000, '2026-11-03', '식비', 1);
      await expense(30000, '2026-11-04', '쇼핑', 3);
      await render(<AnalysisScreen />);

      const card = await satisfactionCard();
      expect(await card.findByText('평가한 지출 2건 기준')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-3')).getByText('60%')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-1')).getByText('40%')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-unavoidable')).getByText('50,000원')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-1')).getByText('20,000원')).toBeTruthy();
      expect(card.queryByTestId('satisfaction-unrated')).toBeNull();
    });

    it('어쩔 수 없는 지출이 없으면 한 줄 안내를 보여주지 않는다', async () => {
      await expense(20000, '2026-11-02', '식비', 1);
      await render(<AnalysisScreen />);

      const card = await satisfactionCard();
      expect(await card.findByText('평가한 지출 1건 기준')).toBeTruthy();
      expect(card.queryByTestId('satisfaction-unavoidable')).toBeNull();
    });

    it('가장 아쉬운 카테고리를 보여준다', async () => {
      await expense(20000, '2026-11-02', '식비', 1);
      await expense(10000, '2026-11-03', '쇼핑', 1);
      await expense(70000, '2026-11-04', '문화·여가', 3);
      await render(<AnalysisScreen />);

      const regret = within(await screen.findByTestId('satisfaction-regret'));
      expect(regret.getByText('가장 아쉬운 카테고리는 식비(20,000원)예요')).toBeTruthy();
    });

    it('아쉬운 지출이 없으면 아쉬운 지출 요약을 숨긴다', async () => {
      await expense(70000, '2026-11-04', '문화·여가', 3);
      await render(<AnalysisScreen />);

      await satisfactionCard();
      expect(screen.queryByTestId('satisfaction-regret')).toBeNull();
    });

    it('평가하지 않은 지출이 있으면 건수를 안내하고, 없으면 안내를 숨긴다', async () => {
      await expense(20000, '2026-11-02', '식비', 1);
      await expense(5000, '2026-11-03', '교통');
      await expense(6000, '2026-11-04', '교통');
      await render(<AnalysisScreen />);

      expect(await screen.findByText(/아직 평가하지 않은 지출 2건이 있어요/)).toBeTruthy();
    });

    it('모든 지출을 평가했으면 평가 안내가 없다', async () => {
      await expense(20000, '2026-11-02', '식비', 1);
      await render(<AnalysisScreen />);

      await satisfactionCard();
      expect(screen.queryByTestId('satisfaction-unrated')).toBeNull();
    });

    it('평가한 지출이 하나도 없으면 막대 대신 평가를 유도하는 안내를 보여준다', async () => {
      await expense(20000, '2026-11-02', '식비');
      await render(<AnalysisScreen />);

      const card = await satisfactionCard();
      expect(await card.findByText(/아직 평가한 지출이 없어요/)).toBeTruthy();
      expect(card.queryByTestId('satisfaction-bar')).toBeNull();
      expect(card.queryByText(/기준/)).toBeNull();
      expect(card.getByText(/아직 평가하지 않은 지출 1건이 있어요/)).toBeTruthy();
    });

    it('이 달에 지출이 없으면 만족도 카드를 보여주지 않는다', async () => {
      await render(<AnalysisScreen />);

      await screen.findByTestId('analysis-summary');
      expect(screen.queryByTestId('analysis-satisfaction')).toBeNull();
    });

    it('수입의 만족도나 다른 달 지출은 섞이지 않는다', async () => {
      await expense(40000, '2026-11-02', '쇼핑', 3);
      await expense(999000, '2026-10-02', '식비', 1);
      await render(<AnalysisScreen />);

      const card = await satisfactionCard();
      expect(await card.findByText('평가한 지출 1건 기준')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-1')).getByText('0%')).toBeTruthy();
    });

    it('월을 바꾸면 그 달의 만족도로 바뀐다', async () => {
      await expense(40000, '2026-11-02', '쇼핑', 3);
      await expense(30000, '2026-10-02', '식비', 1);
      await render(<AnalysisScreen />);
      await screen.findByText('평가한 지출 1건 기준');

      await fireEvent.press(screen.getByLabelText('이전 달'));

      const card = await satisfactionCard();
      expect(await within(card.getByTestId('satisfaction-legend-1')).findByText('100%')).toBeTruthy();
      expect(within(card.getByTestId('satisfaction-legend-3')).getByText('0%')).toBeTruthy();
    });
  });

  describe('지출 흐름 차트', () => {
    const flowCard = async () => within(await screen.findByTestId('analysis-flow'));
    const hidden = { includeHiddenElements: true };

    it('날짜별 지출을 잇는 일별 꺾은선을 보여준다 (누적 아님)', async () => {
      await expense(100000, '2026-11-02');
      await expense(50000, '2026-11-15');
      await render(<AnalysisScreen />);

      const card = await flowCard();
      expect(await card.findByText('지출 흐름')).toBeTruthy();
      expect(card.getByText('일별')).toBeTruthy();
      expect(card.queryByText('누적')).toBeNull();
      expect(card.getByTestId('flow-line', hidden)).toBeTruthy();
      // 지출한 날(2일·15일)에만 점이 있다.
      expect(card.getByTestId('flow-dot-2', hidden)).toBeTruthy();
      expect(card.getByTestId('flow-dot-15', hidden)).toBeTruthy();
      expect(card.queryByTestId('flow-dot-3', hidden)).toBeNull();
    });

    it('지난달 선과 지난달 범례는 없다', async () => {
      await expense(100000, '2026-11-02');
      await expense(70000, '2026-10-10');
      await render(<AnalysisScreen />);

      const card = await flowCard();
      expect(card.queryByTestId('flow-previous-line', hidden)).toBeNull();
      expect(card.queryByText('지난달')).toBeNull();
    });

    it('x축에는 월/일 형식(11/1, 11/10, 11/20, 11/30)이 보인다', async () => {
      await expense(100000, '2026-11-02');
      await render(<AnalysisScreen />);

      const card = await flowCard();
      for (const label of ['11/1', '11/10', '11/20', '11/30']) expect(await card.findByText(label)).toBeTruthy();
      expect(card.queryByText('1일')).toBeNull();
    });

    it('하루 평균 점선과 범례를 보여주고 평균은 요약 카드와 같다', async () => {
      await expense(100000, '2026-11-02');
      await expense(100000, '2026-11-10');
      await expense(200000, '2026-11-20');
      await render(<AnalysisScreen />);

      const card = await flowCard();
      expect(card.getByTestId('flow-average-line', hidden)).toBeTruthy();
      expect(card.getByTestId('flow-legend-average-swatch', hidden)).toBeTruthy();
      // 선이 바닥에 붙어 안 보여도 찾을 수 있게 선 위에 라벨을 둔다
      expect(card.getByText('평균 2만')).toBeTruthy();
      // 400,000 / 20일 = 20,000원 (요약 카드의 하루 평균과 같다)
      expect(await within(card.getByTestId('flow-legend-average')).findByText('20,000원')).toBeTruthy();
      expect(within(screen.getByTestId('analysis-summary')).getByText('20,000원')).toBeTruthy();
    });

    it('가장 많이 쓴 날을 라벨로 강조한다', async () => {
      await expense(100000, '2026-11-02');
      await expense(250000, '2026-11-15');
      await render(<AnalysisScreen />);

      expect(await (await flowCard()).findByText('15일 · 25만')).toBeTruthy();
    });

    it('y축 최대값(하루 지출의 최댓값)을 짧게 표기한다', async () => {
      await expense(250000, '2026-11-15');
      await render(<AnalysisScreen />);

      // 최대값 눈금과 최고 지출일 라벨 둘 다 25만을 보여준다(눈금은 "25만", 라벨은 "15일 · 25만").
      const maxLabel = await (await flowCard()).findByTestId('flow-max-label');
      expect(maxLabel.props.children).toBe('25만');
      expect(screen.getByTestId('flow-peak-label').props.children.join('')).toBe('15일 · 25만');
    });

    it('이 달에 지출이 없으면 차트를 보여주지 않는다', async () => {
      await expense(70000, '2026-10-10');
      await render(<AnalysisScreen />);

      await screen.findByTestId('analysis-summary');
      expect(screen.queryByTestId('analysis-flow')).toBeNull();
    });

    it('월을 바꾸면 그 달 기준의 일별 흐름과 x축으로 바뀐다', async () => {
      await expense(100000, '2026-11-02');
      await expense(310000, '2026-10-05');
      await render(<AnalysisScreen />);
      await screen.findByText('지출 흐름');

      await fireEvent.press(screen.getByLabelText('이전 달'));

      const card = await flowCard();
      expect(await card.findByText('10/31')).toBeTruthy();
      expect(card.getByTestId('flow-dot-5', hidden)).toBeTruthy();
      expect(card.getByText('5일 · 31만')).toBeTruthy();
    });
  });
  describe('카테고리 카드', () => {
    const categoryCard = async () => within(await screen.findByTestId('analysis-category'));
    const hidden = { includeHiddenElements: true };

    it('카테고리별 비율과 금액을 큰 순서대로 보여주고 도넛 가운데에 1위를 적는다', async () => {
      await expense(60000, '2026-11-02', '식비');
      await expense(30000, '2026-11-03', '교통');
      await expense(10000, '2026-11-04', '쇼핑');
      await render(<AnalysisScreen />);

      const card = await categoryCard();
      expect(await card.findByText('카테고리')).toBeTruthy();
      expect(card.getByText('3개 카테고리')).toBeTruthy();
      expect(card.getByTestId('category-donut-top').props.children).toBe('식비');
      expect(within(card.getByTestId('category-row-식비')).getByText('60,000원')).toBeTruthy();
      expect(within(card.getByTestId('category-row-식비')).getByText('60%')).toBeTruthy();
      expect(within(card.getByTestId('category-row-교통')).getByText('30%')).toBeTruthy();
      expect(within(card.getByTestId('category-row-쇼핑')).getByText('10%')).toBeTruthy();
      expect(card.getByTestId('donut-segment-0', hidden)).toBeTruthy();
      expect(card.getByTestId('donut-segment-2', hidden)).toBeTruthy();
    });

    it('상위 5개 뒤의 카테고리는 "그 외"로 묶는다', async () => {
      const categories = ['식비', '교통', '쇼핑', '통신', '교육', '구독', '기타'];
      for (const [i, category] of categories.entries()) await expense((categories.length - i) * 10000, '2026-11-05', category);
      await render(<AnalysisScreen />);

      const card = await categoryCard();
      expect(await card.findByText('7개 카테고리')).toBeTruthy();
      expect(card.getByText('그 외 2개')).toBeTruthy();
      expect(within(card.getByTestId('category-row-그 외')).getByText('30,000원')).toBeTruthy();
      expect(card.queryByTestId('category-row-구독')).toBeNull();
      expect(card.queryByTestId('category-row-기타')).toBeNull();
    });

    it('아쉬운 지출이 있는 카테고리에만 아쉬운 지출 금액을 보여준다', async () => {
      await expense(20000, '2026-11-02', '쇼핑', 1);
      await expense(80000, '2026-11-03', '쇼핑', 3);
      await expense(50000, '2026-11-04', '식비', 3);
      await render(<AnalysisScreen />);

      const card = await categoryCard();
      expect(await card.findByTestId('category-regret-쇼핑')).toBeTruthy();
      expect(within(card.getByTestId('category-row-쇼핑')).getByText('아쉬운 지출 20,000원')).toBeTruthy();
      expect(card.queryByTestId('category-regret-식비')).toBeNull();
    });

    it('수입과 고정지출은 포함하지 않는다', async () => {
      await expense(10000, '2026-11-02', '식비');
      await addTransaction({ amount: 999999, type: 'income', category: '급여', occurredAt: '2026-11-02' });
      await addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });
      await render(<AnalysisScreen />);

      const card = await categoryCard();
      expect(await card.findByText('1개 카테고리')).toBeTruthy();
      expect(card.queryByTestId('category-row-급여')).toBeNull();
      expect(card.queryByText(/넷플릭스|구독/)).toBeNull();
    });

    it('이 달에 지출이 없으면 카드를 보여주지 않는다', async () => {
      await expense(10000, '2026-10-02', '식비');
      await render(<AnalysisScreen />);
      await screen.findByText('이 달에는 지출 내역이 없어요.');

      expect(screen.queryByTestId('analysis-category')).toBeNull();
    });

    it('월을 바꾸면 그 달 기준으로 바뀐다', async () => {
      await expense(10000, '2026-11-02', '식비');
      await expense(40000, '2026-10-05', '교통');
      await render(<AnalysisScreen />);
      await screen.findByTestId('analysis-category');

      await fireEvent.press(screen.getByLabelText('이전 달'));

      const card = await categoryCard();
      expect(await card.findByTestId('category-row-교통')).toBeTruthy();
      expect(card.queryByTestId('category-row-식비')).toBeNull();
    });
  });
  describe('돌아보기', () => {
    const satisfactionCard = async () => within(await screen.findByTestId('analysis-satisfaction'));
    const modal = async () => within(await screen.findByTestId('review-modal'));
    const openReview = async () => fireEvent.press(await screen.findByTestId('satisfaction-review-button'));
    const rowIds = () => screen.queryAllByTestId(/^review-row-/).map((node) => node.props.testID as string);
    const idOf = async (amount: number) => (await listTransactions()).find((t) => t.amount === amount)!.id;
    const satisfactionOf = async (amount: number) => (await listTransactions()).find((t) => t.amount === amount)!.satisfaction;

    it('평가하지 않은 지출이 있으면 돌아보기 버튼이 있다', async () => {
      await expense(5000, '2026-11-02');
      await render(<AnalysisScreen />);

      expect(await screen.findByTestId('satisfaction-review-button')).toBeTruthy();
    });

    it('모두 평가했으면 돌아보기 버튼이 없다', async () => {
      await expense(5000, '2026-11-02', '식비', 2);
      await render(<AnalysisScreen />);

      await satisfactionCard();
      expect(screen.queryByTestId('satisfaction-review-button')).toBeNull();
    });

    it('평가하지 않은 지출만 최신순으로 한 줄씩 보여준다', async () => {
      await expense(5000, '2026-11-02', '식비');
      await expense(3000, '2026-11-05', '교통');
      await expense(7000, '2026-11-03', '쇼핑', 3); // 평가한 지출
      await expense(9000, '2026-10-30', '식비'); // 다른 달
      await addTransaction({ amount: 100000, type: 'income', category: '급여', occurredAt: '2026-11-04' });
      await render(<AnalysisScreen />);

      await openReview();

      const review = await modal();
      expect(await review.findByText('지출 돌아보기')).toBeTruthy();
      const [trafficId, foodId] = [await idOf(3000), await idOf(5000)];
      expect(rowIds()).toEqual([`review-row-${trafficId}`, `review-row-${foodId}`]);
      expect(within(review.getByTestId(`review-row-${trafficId}`)).getByText('3,000원')).toBeTruthy();
      expect(within(review.getByTestId(`review-row-${trafficId}`)).getByText('교통')).toBeTruthy();
      expect(within(review.getByTestId(`review-row-${trafficId}`)).getByText('11월 5일')).toBeTruthy();
      expect(review.getByText('11월에 평가하지 않은 지출 2건 · 이번에 0건 평가했어요')).toBeTruthy();
    });

    it('버튼을 누르면 바로 저장되고 그 줄은 흐려진 채 남으며 남은 건수가 줄어든다', async () => {
      await expense(5000, '2026-11-02', '식비');
      await expense(3000, '2026-11-05', '교통');
      await render(<AnalysisScreen />);
      await openReview();
      const review = await modal();
      const [trafficId, foodId] = [await idOf(3000), await idOf(5000)];
      expect(screen.queryByTestId(`review-overlay-${trafficId}`)).toBeNull();

      await fireEvent.press(await review.findByTestId(`review-${trafficId}-1`));

      expect(await review.findByTestId(`review-overlay-${trafficId}`)).toBeTruthy();
      expect(within(review.getByTestId(`review-overlay-${trafficId}`)).getByText('아쉬워요로 평가했어요')).toBeTruthy();
      expect(rowIds()).toEqual([`review-row-${trafficId}`, `review-row-${foodId}`]); // 줄은 사라지지 않는다
      expect(screen.queryByTestId(`review-overlay-${foodId}`)).toBeNull();
      expect(await satisfactionOf(3000)).toBe(1); // 마치기 전에 이미 저장됐다
      expect(await satisfactionOf(5000)).toBeNull();
      expect(review.getByText('11월에 평가하지 않은 지출 1건 · 이번에 1건 평가했어요')).toBeTruthy();
    });

    it('흐려진 줄의 되돌리기를 누르면 미평가로 돌아가고 건수도 되돌아온다', async () => {
      await expense(5000, '2026-11-02', '식비');
      await expense(3000, '2026-11-05', '교통');
      await render(<AnalysisScreen />);
      await openReview();
      const review = await modal();
      const trafficId = await idOf(3000);
      await fireEvent.press(await review.findByTestId(`review-${trafficId}-1`));
      await review.findByTestId(`review-overlay-${trafficId}`);

      await fireEvent.press(screen.getByTestId(`review-undo-${trafficId}`));

      await waitFor(() => expect(screen.queryByTestId(`review-overlay-${trafficId}`)).toBeNull());
      expect(await satisfactionOf(3000)).toBeNull();
      expect(review.getByText('11월에 평가하지 않은 지출 2건 · 이번에 0건 평가했어요')).toBeTruthy();
      // 되돌린 줄은 다시 평가할 수 있다
      await fireEvent.press(screen.getByTestId(`review-${trafficId}-2`));
      await waitFor(async () => expect(await satisfactionOf(3000)).toBe(2));
    });

    it('되돌리면 막이 서서히 사라진 뒤 걷히고 다시 평가하면 다시 나타난다', async () => {
      await expense(5000, '2026-11-02', '식비');
      await render(<AnalysisScreen />);
      await openReview();
      const id = await idOf(5000);
      await fireEvent.press(await screen.findByTestId(`review-${id}-3`));
      await screen.findByTestId(`review-overlay-${id}`);

      await fireEvent.press(screen.getByTestId(`review-undo-${id}`));

      await waitFor(() => expect(screen.queryByTestId(`review-overlay-${id}`)).toBeNull());
      await fireEvent.press(screen.getByTestId(`review-${id}-2`));
      expect(await screen.findByTestId(`review-overlay-${id}`)).toBeTruthy();
    });

    it('막이 걷히는 동안 바로 다시 평가해도 막이 사라지지 않고 유지된다', async () => {
      await expense(5000, '2026-11-02', '식비');
      await render(<AnalysisScreen />);
      await openReview();
      const id = await idOf(5000);
      await fireEvent.press(await screen.findByTestId(`review-${id}-3`));
      await screen.findByTestId(`review-overlay-${id}`);
      await fireEvent.press(screen.getByTestId(`review-undo-${id}`));

      // 걷히는 중에도 터치가 아래 버튼으로 가므로 곧바로 다시 평가할 수 있다
      await fireEvent.press(screen.getByTestId(`review-${id}-1`));

      await waitFor(async () => expect(await satisfactionOf(5000)).toBe(1));
      // 앞서 시작한 걷히는 애니메이션이 끝나도 새로 평가한 막은 남아 있다
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(screen.getByTestId(`review-overlay-${id}`)).toBeTruthy();
      expect(within(screen.getByTestId(`review-overlay-${id}`)).getByText('아쉬워요로 평가했어요')).toBeTruthy();
    });

    it('여러 건을 평가해도 어느 줄이든 골라서 되돌릴 수 있다', async () => {
      await expense(5000, '2026-11-02', '식비');
      await expense(3000, '2026-11-05', '교통');
      await expense(2000, '2026-11-06', '쇼핑');
      await render(<AnalysisScreen />);
      await openReview();
      await modal();
      const [foodId, trafficId, shopId] = [await idOf(5000), await idOf(3000), await idOf(2000)];
      for (const id of [foodId, trafficId, shopId]) await fireEvent.press(await screen.findByTestId(`review-${id}-3`));
      await waitFor(() => expect(screen.getAllByTestId(/^review-overlay-/)).toHaveLength(3));

      await fireEvent.press(screen.getByTestId(`review-undo-${trafficId}`)); // 가운데 줄만 되돌린다

      await waitFor(() => expect(screen.queryByTestId(`review-overlay-${trafficId}`)).toBeNull());
      expect(screen.getByTestId(`review-overlay-${foodId}`)).toBeTruthy();
      expect(screen.getByTestId(`review-overlay-${shopId}`)).toBeTruthy();
      expect(await satisfactionOf(3000)).toBeNull();
      expect(await satisfactionOf(5000)).toBe(3);
      expect(await satisfactionOf(2000)).toBe(3);
    });

    it('네 가지 만족도(어쩔 수 없어요 포함)로 각각 평가할 수 있고 다 하면 모두 돌아봤다고 알려준다', async () => {
      for (const [i, amount] of [1000, 2000, 3000, 4000].entries()) await expense(amount, `2026-11-0${i + 1}`);
      await render(<AnalysisScreen />);
      await openReview();
      await modal();

      for (const [amount, level] of [[1000, 1], [2000, 2], [3000, 3], [4000, 4]] as const) {
        await fireEvent.press(await screen.findByTestId(`review-${await idOf(amount)}-${level}`));
        await waitFor(async () => expect(await satisfactionOf(amount)).toBe(level));
      }
      expect(await screen.findByTestId('review-done')).toBeTruthy();
      expect(screen.getByText('11월의 지출을 전부 평가했어요.')).toBeTruthy();
      expect(rowIds()).toHaveLength(4); // 평가한 줄은 흐려진 채 남아 있다
    });

    it('마지막 한 건을 평가해 모두 끝났어도 되돌리면 다시 남은 건수가 보인다', async () => {
      await expense(5000, '2026-11-02', '식비');
      await render(<AnalysisScreen />);
      await openReview();
      const id = await idOf(5000);
      await fireEvent.press(await screen.findByTestId(`review-${id}-4`));
      expect(await screen.findByTestId('review-done')).toBeTruthy();

      await fireEvent.press(screen.getByTestId(`review-undo-${id}`));

      await waitFor(() => expect(screen.queryByTestId('review-done')).toBeNull());
      expect(screen.getByText('11월에 평가하지 않은 지출 1건 · 이번에 0건 평가했어요')).toBeTruthy();
      expect(await satisfactionOf(5000)).toBeNull();
    });

    it('한 번에 20건까지 보여주고, 모두 평가하면 이어서 돌아보기로 다음 지출을 불러온다', async () => {
      for (let i = 0; i < 22; i++) await expense(1000 * (i + 1), `2026-11-${String((i % 20) + 1).padStart(2, '0')}`);
      await render(<AnalysisScreen />);
      await openReview();
      const review = await modal();
      await review.findByTestId('review-remaining');
      expect(rowIds()).toHaveLength(20);
      expect(review.getByText('11월에 평가하지 않은 지출 22건 · 이번에 0건 평가했어요')).toBeTruthy();
      expect(screen.queryByTestId('review-more')).toBeNull(); // 아직 다 평가하지 않았다

      for (const rowId of rowIds()) await fireEvent.press(screen.getByTestId(`${rowId.replace('review-row-', 'review-')}-3`));

      expect(await screen.findByText('이어서 돌아보기 (남은 2건)')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('review-more'));

      await waitFor(() => expect(rowIds()).toHaveLength(2));
      expect(screen.queryAllByTestId(/^review-overlay-/)).toHaveLength(0);
      expect(review.getByText('11월에 평가하지 않은 지출 2건 · 이번에 20건 평가했어요')).toBeTruthy();
      expect(screen.queryByTestId('review-more')).toBeNull();
    });

    it('마치면 분석 화면이 새로 불러와 만족도 카드에 반영된다', async () => {
      await expense(5000, '2026-11-02');
      await render(<AnalysisScreen />);
      await openReview();
      await fireEvent.press(await screen.findByTestId(`review-${await idOf(5000)}-3`));
      expect(await screen.findByTestId('review-done')).toBeTruthy();

      await fireEvent.press(screen.getByLabelText('돌아보기 마치기'));

      await waitFor(() => expect(screen.queryByTestId('review-modal')).toBeNull());
      await waitFor(() => expect(screen.queryByTestId('satisfaction-review-button')).toBeNull());
      expect(within((await satisfactionCard()).getByTestId('satisfaction-legend-3')).getByText('100%')).toBeTruthy();
    });

    it('마치기를 누르지 않고 바깥을 눌러 닫아도 평가는 저장돼 있다', async () => {
      await expense(5000, '2026-11-02');
      await render(<AnalysisScreen />);
      await openReview();
      await fireEvent.press(await screen.findByTestId(`review-${await idOf(5000)}-3`));
      await waitFor(async () => expect(await satisfactionOf(5000)).toBe(3));

      await fireEvent.press(screen.getByLabelText('돌아보기 닫기'));

      await waitFor(() => expect(screen.queryByTestId('review-modal')).toBeNull());
      await waitFor(() => expect(screen.queryByTestId('satisfaction-review-button')).toBeNull());
    });

    it('지난 달을 보고 있으면 그 달의 지출을 돌아본다', async () => {
      await expense(5000, '2026-11-02');
      await expense(8000, '2026-10-05');
      await render(<AnalysisScreen />);
      await screen.findByTestId('satisfaction-review-button');
      await fireEvent.press(screen.getByLabelText('이전 달'));
      expect(await (await card()).findByText('10월 지출')).toBeTruthy();

      await openReview();

      const review = await modal();
      expect(await review.findByText('10월에 평가하지 않은 지출 1건 · 이번에 0건 평가했어요')).toBeTruthy();
      expect(rowIds()).toEqual([`review-row-${await idOf(8000)}`]);
    });
  });
});
