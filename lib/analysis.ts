import { daysInMonth } from '@/lib/date';
import { shiftMonth } from '@/lib/month';
import { SATISFACTIONS } from '@/lib/satisfaction';
import type { DayExpense, Satisfaction, SatisfactionRow } from '@/types/domain';

export type ExpenseSummary = {
  /** 내역(기록) 기준 지출 합계. 고정지출은 포함하지 않는다. */
  total: number;
  count: number;
  /** 평균에 쓰는 경과 일수: 이번 달은 오늘까지, 지난 달은 그 달 전체, 미래 달은 0. */
  daysElapsed: number;
  daysInMonth: number;
  isCurrentMonth: boolean;
  /** 하루 평균(경과 일수 기준, 원 단위 반올림). */
  dailyAverage: number;
  /** 이 속도면 월말 지출. 이번 달에만 의미가 있어 지난 달에는 null. 천 원 단위로 반올림한다. */
  projectedTotal: number | null;
  /** 지난달과 같은 시점까지의 비교. */
  previous: {
    /** 지난달 같은 날까지의 지출 합계(지난달이 더 짧으면 지난달 전체). */
    total: number;
    /** total - previous.total. */
    delta: number;
    /** 증감률(%, 반올림). 지난달 지출이 0이면 null. */
    percent: number | null;
  };
};

const sumUpTo = (days: readonly DayExpense[], lastDay: number) =>
  days.filter((d) => d.day <= lastDay).reduce((sum, d) => sum + d.total, 0);

/**
 * 한 달 지출을 요약한다. 진행 중인 달은 지난달 전체가 아니라 **지난달 같은 날짜까지**와 비교해야 공정하다.
 * current·previous는 `monthlyExpenseDays`의 결과이고, today는 오늘(테스트에서 고정하기 위해 받는다).
 */
export function summarizeExpenses(current: readonly DayExpense[], previous: readonly DayExpense[], month: string, today: Date = new Date()): ExpenseSummary {
  const [year, mon] = month.split('-').map(Number);
  const monthDays = daysInMonth(year, mon);
  const currentKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const isCurrentMonth = month === currentKey;
  const daysElapsed = isCurrentMonth ? today.getDate() : month < currentKey ? monthDays : 0;

  const total = current.reduce((sum, d) => sum + d.total, 0);
  const count = current.reduce((sum, d) => sum + d.count, 0);
  const dailyAverage = daysElapsed > 0 ? Math.round(total / daysElapsed) : 0;
  const projectedTotal = isCurrentMonth && daysElapsed > 0 ? Math.round((total * monthDays) / daysElapsed / 1000) * 1000 : null;

  const [previousYear, previousMon] = shiftMonth(month, -1).split('-').map(Number);
  const previousTotal = sumUpTo(previous, Math.min(daysElapsed, daysInMonth(previousYear, previousMon)));
  const delta = total - previousTotal;
  const percent = previousTotal > 0 ? Math.round((delta / previousTotal) * 100) : null;

  return { total, count, daysElapsed, daysInMonth: monthDays, isCurrentMonth, dailyAverage, projectedTotal, previous: { total: previousTotal, delta, percent } };
}

/**
 * 합이 정확히 100이 되도록 비율(%)을 나눈다(가장 큰 나머지 방식). 단순 반올림은 33·33·33처럼 99가 되거나 101이 될 수 있다.
 * 합계가 0이면 모두 0이다.
 */
export function distributePercents(values: readonly number[]): number[] {
  const sum = values.reduce((a, b) => a + b, 0);
  if (sum <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / sum) * 100);
  const result = exact.map(Math.floor);
  let remaining = 100 - result.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => ({ i, rest: e - Math.floor(e) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (remaining <= 0) break;
    result[i] += 1;
    remaining -= 1;
  }
  return result;
}

export type SatisfactionLevelSummary = {
  count: number;
  total: number;
  /** 평가한 지출 금액 중 이 만족도의 비율(%, 세 가지 합이 100). 평가한 지출이 없으면 0. */
  percent: number;
};

export type SatisfactionSummary = {
  /** 평가한 지출(만족도가 있는 것). */
  rated: { count: number; total: number };
  /** 아직 평가하지 않은 지출. */
  unrated: { count: number; total: number };
  byLevel: Record<Satisfaction, SatisfactionLevelSummary>;
  /** 아쉬운 지출이 전체 지출(평가 전 포함)에서 차지하는 비율(%, 반올림). 지출이 없으면 0. */
  regretShare: number;
  /** 아쉬운 지출이 가장 큰 카테고리(금액, 같으면 건수, 같으면 이름순). 아쉬운 지출이 없으면 null. */
  topRegretCategory: { category: string; total: number; count: number } | null;
};

/** 한 달 지출의 만족도 요약. 비율은 건수가 아니라 금액 기준이다(절약 효과가 큰 쪽이 눈에 띄도록). */
export function summarizeSatisfaction(rows: readonly SatisfactionRow[]): SatisfactionSummary {
  const sumOf = (list: readonly SatisfactionRow[]) => ({
    count: list.reduce((n, r) => n + r.count, 0),
    total: list.reduce((n, r) => n + r.total, 0),
  });
  const ratedRows = rows.filter((r) => r.satisfaction !== null);
  const rated = sumOf(ratedRows);
  const unrated = sumOf(rows.filter((r) => r.satisfaction === null));

  const levelRows = SATISFACTIONS.map((level) => sumOf(ratedRows.filter((r) => r.satisfaction === level)));
  const percents = distributePercents(levelRows.map((l) => l.total));
  const byLevel = Object.fromEntries(SATISFACTIONS.map((level, i) => [level, { ...levelRows[i], percent: percents[i] }])) as Record<Satisfaction, SatisfactionLevelSummary>;

  const regretByCategory = new Map<string, { total: number; count: number }>();
  for (const row of rows.filter((r) => r.satisfaction === 1)) {
    const current = regretByCategory.get(row.category) ?? { total: 0, count: 0 };
    regretByCategory.set(row.category, { total: current.total + row.total, count: current.count + row.count });
  }
  const topRegretCategory =
    [...regretByCategory.entries()]
      .map(([category, value]) => ({ category, ...value }))
      .sort((a, b) => b.total - a.total || b.count - a.count || a.category.localeCompare(b.category, 'ko'))[0] ?? null;

  const grandTotal = rated.total + unrated.total;
  return { rated, unrated, byLevel, regretShare: grandTotal > 0 ? Math.round((byLevel[1].total / grandTotal) * 100) : 0, topRegretCategory };
}

export type FlowPoint = { day: number; value: number };

export type DailyFlow = {
  /** 선택한 달(YYYY-MM). x축 라벨 "11/1"에 쓴다. */
  month: string;
  /** x축의 마지막 날 = 그 달의 일수. */
  domainEnd: number;
  /** x축에 표시할 날짜: 1일, 10일, 20일, 마지막 날. */
  ticks: number[];
  /** 날마다 그날의 지출 합계. 이번 달은 오늘까지, 지난 달은 그 달 전체, 미래 달은 비어 있다. 지출이 없는 날은 0이다. */
  points: FlowPoint[];
  total: number;
  /** 하루 평균(경과 일수 기준, 요약 카드와 같은 값). */
  average: number;
  /** 하루 지출이 가장 큰 날(같으면 앞선 날). 지출이 없으면 null. */
  peak: FlowPoint | null;
  /** y축 최대값(하루 지출의 최댓값, 최소 1). */
  max: number;
};

/** x축 라벨 "11/1". 월·일 모두 0을 채우지 않는다. */
export function formatFlowTick(month: string, day: number): string {
  return `${Number(month.slice(5, 7))}/${day}`;
}

/**
 * 한 달의 일별 지출 흐름(날짜마다 그날 얼마를 썼는지) 데이터를 만든다. 누적이 아니라 날마다의 금액이라 오르내리고,
 * 하루 평균선과 가장 많이 쓴 날을 기준·강조로 함께 준다. days는 `monthlyExpenseDays`의 결과이고 today는 오늘이다.
 */
export function buildDailyFlow(days: readonly DayExpense[], month: string, today: Date = new Date()): DailyFlow {
  const [year, mon] = month.split('-').map(Number);
  const monthDays = daysInMonth(year, mon);
  const currentKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const lastDay = month === currentKey ? today.getDate() : month < currentKey ? monthDays : 0;

  const byDay = new Map(days.map((d) => [d.day, d.total]));
  const points: FlowPoint[] = Array.from({ length: lastDay }, (_, i) => ({ day: i + 1, value: byDay.get(i + 1) ?? 0 }));
  const total = points.reduce((sum, p) => sum + p.value, 0);
  const peak = points.reduce<FlowPoint | null>((best, p) => (p.value > 0 && (best === null || p.value > best.value) ? p : best), null);

  return {
    month,
    domainEnd: monthDays,
    ticks: [1, 10, 20, monthDays],
    points,
    total,
    average: lastDay > 0 ? Math.round(total / lastDay) : 0,
    peak,
    max: Math.max(peak?.value ?? 0, 1),
  };
}
