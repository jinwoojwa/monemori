import { summarizeExpenses } from '@/lib/analysis';
import type { DayExpense } from '@/types/domain';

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
