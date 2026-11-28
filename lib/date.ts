import { formatLocalDate } from '@/lib/validation';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export const WEEKDAY_LABELS = WEEKDAYS;

/** 기기 로컬 시간대 기준 오늘 YYYY-MM-DD. */
export function todayString(): string {
  return formatLocalDate();
}

/** 오늘에서 daysAgo일 전 날짜 YYYY-MM-DD. (로컬 시간대 기준) */
export function daysAgoString(daysAgo: number, from: Date = new Date()): string {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() - daysAgo);
  return formatLocalDate(date);
}

/** YYYY-MM-DD의 요일(일=0 … 토=6). 시간대에 영향을 받지 않도록 UTC로 계산한다. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** "2026-11-30" → "2026년 11월 30일 (월)". 형식이 맞지 않으면 원문을 그대로 돌려준다. */
export function formatDateLabel(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  return `${Number(match[1])}년 ${Number(match[2])}월 ${Number(match[3])}일 (${WEEKDAYS[weekdayOf(date)]})`;
}

/** 해당 월의 일수. month는 1~12. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 해당 월 1일의 요일(일=0 … 토=6). month는 1~12. */
export function firstWeekdayOf(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

/** 연·월·일(1~)로 YYYY-MM-DD를 만든다. */
export function toDateString(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
