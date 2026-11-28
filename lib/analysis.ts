import { daysInMonth } from '@/lib/date';
import { shiftMonth } from '@/lib/month';
import type { DayExpense } from '@/types/domain';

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
