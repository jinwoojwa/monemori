import { formatLocalDate } from '@/lib/validation';

/** 기기 로컬 시간대 기준 현재 월 YYYY-MM. (toISOString은 UTC라 월 경계에서 어긋난다) */
export function currentMonth(date: Date = new Date()): string {
  return formatLocalDate(date).slice(0, 7);
}

/** YYYY-MM에서 delta개월 이동한 월을 돌려준다. 연도 경계를 넘을 수 있다. */
export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split('-').map(Number);
  const index = year * 12 + (mon - 1) + delta;
  const nextYear = Math.floor(index / 12);
  const nextMonth = (index % 12) + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

/** month가 현재 월보다 이후인지. YYYY-MM은 문자열 비교가 곧 시간순이다. */
export function isFutureMonth(month: string, date: Date = new Date()): boolean {
  return month > currentMonth(date);
}

/** YYYY-MM에서 연도(숫자). */
export function yearOf(month: string): number {
  return Number(month.slice(0, 4));
}

/** 연도와 월(1~12)로 YYYY-MM을 만든다. */
export function toMonth(year: number, monthNumber: number): string {
  return `${String(year).padStart(4, '0')}-${String(monthNumber).padStart(2, '0')}`;
}

/** YYYY-MM을 "2026년 9월"로. 월은 0을 채우지 않는다(`2026-09` → `2026년 9월`). */
export function formatMonthLabel(month: string): string {
  const [year, mon] = month.split('-');
  return `${Number(year)}년 ${Number(mon)}월`;
}
