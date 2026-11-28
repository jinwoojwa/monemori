import { daysInMonth } from '@/lib/date';
import { shiftMonth } from '@/lib/month';
import { UNAVOIDABLE } from '@/lib/satisfaction';
import type { DayExpense, SatisfactionRow } from '@/types/domain';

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

/** 만족도 비율에 쓰는 세 단계(어쩔 수 없어요는 비율에서 뺀다). */
export type RatedLevel = 1 | 2 | 3;
const RATED_LEVELS: readonly RatedLevel[] = [1, 2, 3];

export type SatisfactionSummary = {
  /** 만족/보통/아쉬움으로 평가한 지출. 어쩔 수 없어요와 평가하지 않은 지출은 포함하지 않는다. */
  rated: { count: number; total: number };
  /** "어쩔 수 없어요"로 표시한 필수 지출. 만족도 비율과 아쉬운 지출 비중 계산에서 뺀다. */
  unavoidable: { count: number; total: number };
  /** 아직 평가하지 않은 지출. */
  unrated: { count: number; total: number };
  byLevel: Record<RatedLevel, SatisfactionLevelSummary>;
  /** 아쉬운 지출이 가장 큰 카테고리(금액, 같으면 건수, 같으면 이름순). 아쉬운 지출이 없으면 null. */
  topRegretCategory: { category: string; total: number; count: number } | null;
};

/** 한 달 지출의 만족도 요약. 비율은 건수가 아니라 금액 기준이다(절약 효과가 큰 쪽이 눈에 띄도록). */
export function summarizeSatisfaction(rows: readonly SatisfactionRow[]): SatisfactionSummary {
  const sumOf = (list: readonly SatisfactionRow[]) => ({
    count: list.reduce((n, r) => n + r.count, 0),
    total: list.reduce((n, r) => n + r.total, 0),
  });
  const ratedRows = rows.filter((r) => r.satisfaction !== null && r.satisfaction !== UNAVOIDABLE);
  const rated = sumOf(ratedRows);
  const unavoidable = sumOf(rows.filter((r) => r.satisfaction === UNAVOIDABLE));
  const unrated = sumOf(rows.filter((r) => r.satisfaction === null));

  const levelRows = RATED_LEVELS.map((level) => sumOf(ratedRows.filter((r) => r.satisfaction === level)));
  const percents = distributePercents(levelRows.map((l) => l.total));
  const byLevel = Object.fromEntries(RATED_LEVELS.map((level, i) => [level, { ...levelRows[i], percent: percents[i] }])) as Record<RatedLevel, SatisfactionLevelSummary>;

  const regretByCategory = new Map<string, { total: number; count: number }>();
  for (const row of rows.filter((r) => r.satisfaction === 1)) {
    const current = regretByCategory.get(row.category) ?? { total: 0, count: 0 };
    regretByCategory.set(row.category, { total: current.total + row.total, count: current.count + row.count });
  }
  const topRegretCategory =
    [...regretByCategory.entries()]
      .map(([category, value]) => ({ category, ...value }))
      .sort((a, b) => b.total - a.total || b.count - a.count || a.category.localeCompare(b.category, 'ko'))[0] ?? null;

  return { rated, unavoidable, unrated, byLevel, topRegretCategory };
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

/** 카테고리 도넛·목록의 한 칸. 상위 카테고리 하나이거나, 나머지를 묶은 "그 외"다. */
export type CategorySlice = {
  /** 카테고리 이름. 묶음이면 "그 외". */
  name: string;
  /** 나머지를 묶은 칸이면 true. */
  isOther: boolean;
  /** 묶음에 들어간 카테고리 수(일반 칸은 1). */
  categoryCount: number;
  total: number;
  count: number;
  /** 전체 지출 중 이 칸의 비율(%, 모든 칸의 합이 100). */
  percent: number;
  /** 이 칸 지출 중 아쉬웠던(만족도 1) 금액. */
  regretTotal: number;
};

export type CategorySummary = {
  total: number;
  /** 지출이 있는 카테고리 수. */
  categoryCount: number;
  /** 금액이 큰 순서의 칸. 상위 `limit`개와, 넘치면 마지막에 "그 외". */
  slices: CategorySlice[];
};

export const CATEGORY_TOP_COUNT = 5;

/**
 * 한 달 지출의 카테고리별 비중. 같은 카테고리는 만족도와 상관없이 합치고 금액(같으면 건수, 이름순)이 큰 순으로 정렬한다.
 * 상위 5개만 따로 보이고 나머지는 "그 외"로 묶는다(6개째 하나만 남으면 묶지 않고 그대로 보인다).
 */
export function summarizeCategories(rows: readonly SatisfactionRow[], limit = CATEGORY_TOP_COUNT): CategorySummary {
  const byCategory = new Map<string, { total: number; count: number; regretTotal: number }>();
  for (const row of rows) {
    const current = byCategory.get(row.category) ?? { total: 0, count: 0, regretTotal: 0 };
    byCategory.set(row.category, {
      total: current.total + row.total,
      count: current.count + row.count,
      regretTotal: current.regretTotal + (row.satisfaction === 1 ? row.total : 0),
    });
  }
  const sorted = [...byCategory.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total || b.count - a.count || a.name.localeCompare(b.name, 'ko'));

  const grandTotal = sorted.reduce((n, c) => n + c.total, 0);
  const keep = sorted.length > limit + 1 ? limit : sorted.length;
  const rest = sorted.slice(keep);
  const entries = sorted.slice(0, keep).map((c) => ({ ...c, isOther: false, categoryCount: 1 }));
  if (rest.length > 0) {
    entries.push({
      name: '그 외',
      isOther: true,
      categoryCount: rest.length,
      total: rest.reduce((n, c) => n + c.total, 0),
      count: rest.reduce((n, c) => n + c.count, 0),
      regretTotal: rest.reduce((n, c) => n + c.regretTotal, 0),
    });
  }
  const percents = distributePercents(entries.map((e) => e.total));
  const slices = entries.map((e, i) => ({ ...e, percent: percents[i] }));
  return { total: grandTotal, categoryCount: sorted.length, slices };
}
