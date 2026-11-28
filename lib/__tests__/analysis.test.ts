import { buildDailyFlow, distributePercents, formatFlowTick, summarizeCategories, summarizeExpenses, summarizeSatisfaction } from '@/lib/analysis';
import type { DayExpense, SatisfactionRow } from '@/types/domain';

const day = (d: number, total: number, count = 1): DayExpense => ({ day: d, total, count });

describe('summarizeExpenses', () => {
  // 오늘은 2026-11-20 (11월은 30일)
  const today = new Date(2026, 10, 20);

  it('이번 달 합계·건수·하루 평균(오늘까지)·월말 예상을 계산한다', () => {
    const summary = summarizeExpenses([day(1, 100000, 2), day(10, 200000), day(20, 100000, 3)], [], '2026-11', today);

    expect(summary).toMatchObject({ total: 400000, count: 6, daysElapsed: 20, daysInMonth: 30, isCurrentMonth: true, dailyAverage: 20000 });
    // 400,000 / 20일 × 30일 = 600,000
    expect(summary.projectedTotal).toBe(600000);
  });

  it('월말 예상은 천 원 단위로 반올림한다', () => {
    // 123,456 / 20 × 30 = 185,184 → 185,000
    expect(summarizeExpenses([day(5, 123456)], [], '2026-11', today).projectedTotal).toBe(185000);
  });

  it('지난 달은 그 달 전체 일수로 평균을 내고 월말 예상은 없다', () => {
    const summary = summarizeExpenses([day(3, 300000)], [], '2026-10', today);

    expect(summary).toMatchObject({ isCurrentMonth: false, daysElapsed: 31, daysInMonth: 31, dailyAverage: 9677, projectedTotal: null });
  });

  it('미래 달은 경과 일수가 0이라 평균·예상이 없다', () => {
    const summary = summarizeExpenses([], [], '2026-12', today);

    expect(summary).toMatchObject({ daysElapsed: 0, dailyAverage: 0, projectedTotal: null, total: 0, count: 0 });
  });

  it('지난달과는 같은 날짜(20일)까지의 합계로 비교한다', () => {
    // 지난달: 5일 100,000 / 15일 100,000 / 25일 900,000(오늘 시점에는 아직 없던 지출)
    const summary = summarizeExpenses([day(2, 150000), day(18, 150000)], [day(5, 100000), day(15, 100000), day(25, 900000)], '2026-11', today);

    expect(summary.previous).toEqual({ total: 200000, delta: 100000, percent: 50 });
  });

  it('지난달이 같은 날짜까지 0이면 증감률은 null이다', () => {
    const summary = summarizeExpenses([day(2, 50000)], [day(25, 900000)], '2026-11', today);

    expect(summary.previous).toEqual({ total: 0, delta: 50000, percent: null });
  });

  it('줄었으면 delta와 percent가 음수다', () => {
    const summary = summarizeExpenses([day(2, 60000)], [day(1, 100000)], '2026-11', today);

    expect(summary.previous).toEqual({ total: 100000, delta: -40000, percent: -40 });
  });

  it('지난 달을 볼 때는 그 앞달 전체와 비교한다 (2월은 28일이라 28일까지)', () => {
    // 2026-03을 볼 때 비교 대상은 2월: 28일까지가 전체
    const summary = summarizeExpenses([day(31, 300000)], [day(1, 100000), day(28, 100000)], '2026-03', today);

    expect(summary.previous).toMatchObject({ total: 200000, delta: 100000, percent: 50 });
  });

  it('이번 달이 지난달보다 짧은 경우에도 문제없다 (3월 31일에 2월 28일까지 비교)', () => {
    const summary = summarizeExpenses([day(1, 100000)], [day(28, 50000)], '2026-03', new Date(2026, 2, 31));

    expect(summary.previous.total).toBe(50000);
  });

  it('지출이 전혀 없으면 모두 0이다', () => {
    expect(summarizeExpenses([], [], '2026-11', today)).toMatchObject({ total: 0, count: 0, dailyAverage: 0, projectedTotal: 0, previous: { total: 0, delta: 0, percent: null } });
  });

  it('오늘이 1일이면 1일치로 평균과 예상을 계산한다', () => {
    const summary = summarizeExpenses([day(1, 10000)], [], '2026-11', new Date(2026, 10, 1));

    expect(summary).toMatchObject({ daysElapsed: 1, dailyAverage: 10000, projectedTotal: 300000 });
  });
});

describe('distributePercents', () => {
  it('합이 항상 100이 되도록 나눈다 (단순 반올림이면 99나 101이 되는 경우)', () => {
    expect(distributePercents([1, 1, 1])).toEqual([34, 33, 33]);
    expect(distributePercents([1, 1, 1]).reduce((a, b) => a + b, 0)).toBe(100);
    expect(distributePercents([2, 2, 2, 1, 1]).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('정확히 나눠떨어지면 그대로다', () => {
    expect(distributePercents([40, 35, 25])).toEqual([40, 35, 25]);
    expect(distributePercents([1, 1])).toEqual([50, 50]);
  });

  it('하나가 전부이거나 합계가 0이면 100/0, 모두 0이다', () => {
    expect(distributePercents([0, 5, 0])).toEqual([0, 100, 0]);
    expect(distributePercents([0, 0, 0])).toEqual([0, 0, 0]);
    expect(distributePercents([])).toEqual([]);
  });

  it('가장 큰 나머지를 가진 쪽이 1을 더 받는다', () => {
    // 2/3, 1/3 → 66.6…, 33.3… → 67, 33
    expect(distributePercents([2, 1])).toEqual([67, 33]);
  });
});

describe('summarizeSatisfaction', () => {
  const row = (satisfaction: SatisfactionRow['satisfaction'], category: string, total: number, count = 1): SatisfactionRow => ({ satisfaction, category, total, count });

  it('평가한 지출과 평가하지 않은 지출을 나눠 합산한다', () => {
    const summary = summarizeSatisfaction([row(1, '식비', 30000, 2), row(3, '쇼핑', 70000), row(null, '교통', 5000, 3)]);

    expect(summary.rated).toEqual({ count: 3, total: 100000 });
    expect(summary.unrated).toEqual({ count: 3, total: 5000 });
  });

  it('만족도별 금액 비율(평가한 지출 기준)은 합이 100이고 건수·금액도 함께 준다', () => {
    const summary = summarizeSatisfaction([row(3, '쇼핑', 40000, 2), row(2, '식비', 35000), row(1, '식비', 25000, 3)]);

    expect(summary.byLevel[3]).toEqual({ count: 2, total: 40000, percent: 40 });
    expect(summary.byLevel[2]).toEqual({ count: 1, total: 35000, percent: 35 });
    expect(summary.byLevel[1]).toEqual({ count: 3, total: 25000, percent: 25 });
  });

  it('같은 만족도의 여러 카테고리 행을 합친다', () => {
    const summary = summarizeSatisfaction([row(1, '식비', 10000), row(1, '쇼핑', 20000), row(1, '교통', 5000)]);

    expect(summary.byLevel[1]).toMatchObject({ count: 3, total: 35000, percent: 100 });
    expect(summary.byLevel[2]).toMatchObject({ count: 0, total: 0, percent: 0 });
  });

  it('가장 아쉬운 카테고리는 아쉬운 지출 금액이 큰 카테고리다', () => {
    const summary = summarizeSatisfaction([
      row(1, '식비', 10000, 5),
      row(1, '식비', 15000, 1), // 같은 카테고리의 다른 행은 합친다: 식비 25,000
      row(1, '쇼핑', 24000),
      row(3, '문화·여가', 900000), // 만족한 지출은 영향이 없다
    ]);

    expect(summary.topRegretCategory).toEqual({ category: '식비', total: 25000, count: 6 });
  });

  it('금액이 같으면 건수가 많은 카테고리, 그것도 같으면 이름순이다', () => {
    expect(summarizeSatisfaction([row(1, '쇼핑', 10000, 1), row(1, '식비', 10000, 3)]).topRegretCategory?.category).toBe('식비');
    expect(summarizeSatisfaction([row(1, '쇼핑', 10000, 2), row(1, '교통', 10000, 2)]).topRegretCategory?.category).toBe('교통');
  });

  it('아쉬운 지출이 없으면 topRegretCategory가 null이다', () => {
    const summary = summarizeSatisfaction([row(3, '쇼핑', 50000), row(2, '식비', 10000)]);

    expect(summary.topRegretCategory).toBeNull();
  });

  it('어쩔 수 없어요는 만족도 비율과 평가한 지출에서 빼고 따로 합산한다', () => {
    const summary = summarizeSatisfaction([row(4, '교통', 30000, 20), row(1, '식비', 10000), row(3, '쇼핑', 30000)]);

    expect(summary.unavoidable).toEqual({ count: 20, total: 30000 });
    expect(summary.rated).toEqual({ count: 2, total: 40000 });
    expect(summary.byLevel[1].percent).toBe(25);
    expect(summary.byLevel[3].percent).toBe(75);
    expect(summary.unrated).toEqual({ count: 0, total: 0 });
  });

  it('가장 아쉬운 카테고리에 어쩔 수 없는 지출은 들어가지 않는다', () => {
    const summary = summarizeSatisfaction([row(4, '교통', 900000), row(1, '식비', 1000)]);

    expect(summary.topRegretCategory?.category).toBe('식비');
  });

  it('평가한 지출이 없으면 모두 0이다', () => {
    const summary = summarizeSatisfaction([row(null, '식비', 10000, 2)]);

    expect(summary.rated).toEqual({ count: 0, total: 0 });
    expect(summary.byLevel[1].percent + summary.byLevel[2].percent + summary.byLevel[3].percent).toBe(0);
    expect(summary.unrated).toEqual({ count: 2, total: 10000 });
  });

  it('행이 없으면 빈 요약이다', () => {
    const summary = summarizeSatisfaction([]);

    expect(summary).toMatchObject({ rated: { count: 0, total: 0 }, unavoidable: { count: 0, total: 0 }, unrated: { count: 0, total: 0 }, topRegretCategory: null });
  });
});

describe('buildDailyFlow', () => {
  // 오늘은 2026-11-20 (11월은 30일)
  const today = new Date(2026, 10, 20);

  it('날짜마다 그날의 지출 금액을 만든다 (누적이 아니라 오르내린다)', () => {
    const flow = buildDailyFlow([day(2, 1000), day(5, 2000), day(6, 500), day(20, 3000)], '2026-11', today);

    expect(flow.points).toHaveLength(20);
    expect(flow.points[0]).toEqual({ day: 1, value: 0 });
    expect(flow.points[1]).toEqual({ day: 2, value: 1000 });
    expect(flow.points[4]).toEqual({ day: 5, value: 2000 });
    // 5일(2,000)보다 6일(500)이 작아서 선이 내려간다.
    expect(flow.points[5]).toEqual({ day: 6, value: 500 });
    // 지출이 없는 날은 0이다.
    expect(flow.points[10]).toEqual({ day: 11, value: 0 });
    expect(flow.points.at(-1)).toEqual({ day: 20, value: 3000 });
    expect(flow.total).toBe(6500);
  });

  it('이번 달은 오늘까지만 만들고 오늘 이후의 지출 데이터는 무시한다', () => {
    const flow = buildDailyFlow([day(5, 1000), day(25, 9999)], '2026-11', today);

    expect(flow.points.at(-1)?.day).toBe(20);
    expect(flow.total).toBe(1000);
    expect(flow.peak).toEqual({ day: 5, value: 1000 });
  });

  it('하루 평균은 경과 일수 기준이며 요약 카드와 같은 값이다', () => {
    const days = [day(1, 100000, 2), day(10, 200000), day(20, 100000, 3)];
    const flow = buildDailyFlow(days, '2026-11', today);

    // 400,000 / 20일
    expect(flow.average).toBe(20000);
    expect(flow.average).toBe(summarizeExpenses(days, [], '2026-11', today).dailyAverage);
  });

  it('가장 많이 쓴 날(peak)을 찾고, 같은 금액이면 앞선 날을 고른다', () => {
    expect(buildDailyFlow([day(3, 5000), day(12, 90000), day(15, 20000)], '2026-11', today).peak).toEqual({ day: 12, value: 90000 });
    expect(buildDailyFlow([day(3, 7000), day(9, 7000)], '2026-11', today).peak).toEqual({ day: 3, value: 7000 });
  });

  it('y축 최대값은 하루 지출의 최댓값이고 지출이 없으면 최소 1이다', () => {
    expect(buildDailyFlow([day(3, 5000), day(12, 90000)], '2026-11', today).max).toBe(90000);
    expect(buildDailyFlow([], '2026-11', today).max).toBe(1);
  });

  it('x축은 그 달의 일수까지이고 눈금은 1·10·20·마지막 날이다', () => {
    expect(buildDailyFlow([], '2026-11', today)).toMatchObject({ domainEnd: 30, ticks: [1, 10, 20, 30] });
    expect(buildDailyFlow([], '2026-10', today)).toMatchObject({ domainEnd: 31, ticks: [1, 10, 20, 31] });
    expect(buildDailyFlow([], '2026-02', today)).toMatchObject({ domainEnd: 28, ticks: [1, 10, 20, 28] });
    expect(buildDailyFlow([], '2024-02', today)).toMatchObject({ domainEnd: 29, ticks: [1, 10, 20, 29] });
  });

  it('지난 달은 그 달 전체를, 미래 달은 빈 목록을 만든다', () => {
    const past = buildDailyFlow([day(1, 100), day(31, 200)], '2026-10', today);
    expect(past.points).toHaveLength(31);
    expect(past.total).toBe(300);
    expect(past.average).toBe(10); // 300 / 31일 = 9.67 → 10

    const future = buildDailyFlow([], '2026-12', today);
    expect(future.points).toEqual([]);
    expect(future).toMatchObject({ total: 0, average: 0, peak: null });
  });

  it('지출이 없는 이번 달은 평균 0, peak 없음이다', () => {
    expect(buildDailyFlow([], '2026-11', today)).toMatchObject({ total: 0, average: 0, peak: null });
  });
});

describe('formatFlowTick', () => {
  it('월/일을 0을 채우지 않고 "11/1"처럼 만든다', () => {
    expect(formatFlowTick('2026-11', 1)).toBe('11/1');
    expect(formatFlowTick('2026-11', 10)).toBe('11/10');
    expect(formatFlowTick('2026-09', 20)).toBe('9/20');
    expect(formatFlowTick('2027-01', 31)).toBe('1/31');
  });
});

describe('summarizeCategories', () => {
  const row = (category: string, total: number, satisfaction: SatisfactionRow['satisfaction'] = null, count = 1): SatisfactionRow => ({ satisfaction, category, total, count });

  it('같은 카테고리는 만족도와 상관없이 합쳐 금액이 큰 순으로 정렬한다', () => {
    const summary = summarizeCategories([row('식비', 10000, 3), row('교통', 30000), row('식비', 30000, 1, 2)]);

    expect(summary.total).toBe(70000);
    expect(summary.categoryCount).toBe(2);
    expect(summary.slices.map((s) => [s.name, s.total, s.count, s.percent])).toEqual([
      ['식비', 40000, 3, 57],
      ['교통', 30000, 1, 43],
    ]);
  });

  it('카테고리의 아쉬운 지출 금액을 구한다', () => {
    const summary = summarizeCategories([row('쇼핑', 20000, 1), row('쇼핑', 60000, 3), row('쇼핑', 20000), row('식비', 5000, 3)]);

    expect(summary.slices[0]).toMatchObject({ name: '쇼핑', regretTotal: 20000 });
    expect(summary.slices[1]).toMatchObject({ name: '식비', regretTotal: 0 });
  });

  it('상위 5개만 따로 보이고 나머지는 "그 외"로 묶는다', () => {
    const names = ['가', '나', '다', '라', '마', '바', '사', '아'];
    const rows = names.map((name, i) => row(name, (names.length - i) * 1000, i === 7 ? 1 : null));
    const summary = summarizeCategories(rows);

    expect(summary.categoryCount).toBe(8);
    expect(summary.slices.map((s) => s.name)).toEqual(['가', '나', '다', '라', '마', '그 외']);
    // 바 3,000 + 사 2,000 + 아 1,000, 이 중 아(1,000)가 아쉬운 지출
    expect(summary.slices[5]).toMatchObject({ isOther: true, categoryCount: 3, total: 6000, count: 3, regretTotal: 1000 });
    expect(summary.slices.reduce((n, s) => n + s.percent, 0)).toBe(100);
  });

  it('6번째 카테고리 하나만 남으면 묶지 않고 그대로 보여준다', () => {
    const names = ['가', '나', '다', '라', '마', '바'];
    const summary = summarizeCategories(names.map((name, i) => row(name, (names.length - i) * 1000)));

    expect(summary.slices.map((s) => s.name)).toEqual(names);
    expect(summary.slices.some((s) => s.isOther)).toBe(false);
  });

  it('금액이 같으면 건수, 이름순으로 정렬한다', () => {
    const summary = summarizeCategories([row('나', 1000), row('가', 1000), row('다', 1000, null, 3)]);

    expect(summary.slices.map((s) => s.name)).toEqual(['다', '가', '나']);
  });

  it('비율의 합은 항상 100이다', () => {
    const summary = summarizeCategories([row('가', 1), row('나', 1), row('다', 1)]);

    expect(summary.slices.reduce((n, s) => n + s.percent, 0)).toBe(100);
  });

  it('지출이 없으면 빈 요약이다', () => {
    expect(summarizeCategories([])).toEqual({ total: 0, categoryCount: 0, slices: [] });
  });
});
