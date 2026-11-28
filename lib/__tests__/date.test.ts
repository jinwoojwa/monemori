import { daysAgoString, daysInMonth, firstWeekdayOf, formatDateLabel, toDateString, weekdayOf } from '@/lib/date';

describe('weekdayOf / formatDateLabel', () => {
  it('날짜의 요일을 구한다', () => {
    expect(weekdayOf('2026-11-30')).toBe(1); // 월
    expect(weekdayOf('2026-11-29')).toBe(0); // 일
    expect(weekdayOf('2026-02-28')).toBe(6); // 토
  });

  it('요일을 붙여 한국어로 표시한다', () => {
    expect(formatDateLabel('2026-11-30')).toBe('2026년 11월 30일 (월)');
    expect(formatDateLabel('2026-01-05')).toBe('2026년 1월 5일 (월)');
    expect(formatDateLabel('2024-02-29')).toBe('2024년 2월 29일 (목)');
  });

  it('형식이 맞지 않으면 원문을 돌려준다', () => {
    expect(formatDateLabel('')).toBe('');
    expect(formatDateLabel('11월 30일')).toBe('11월 30일');
  });
});

describe('daysAgoString', () => {
  const from = new Date(2026, 10, 30); // 2026-11-30

  it('오늘·어제·그제 날짜를 구한다', () => {
    expect(daysAgoString(0, from)).toBe('2026-11-30');
    expect(daysAgoString(1, from)).toBe('2026-11-29');
    expect(daysAgoString(2, from)).toBe('2026-11-28');
  });

  it('월·연도 경계를 넘는다', () => {
    expect(daysAgoString(1, new Date(2026, 2, 1))).toBe('2026-02-28');
    expect(daysAgoString(2, new Date(2026, 0, 1))).toBe('2025-12-30');
    expect(daysAgoString(1, new Date(2024, 2, 1))).toBe('2024-02-29');
  });
});

describe('달력 도우미', () => {
  it('월의 일수를 윤년까지 맞게 구한다', () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 11)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('월 1일의 요일을 구한다', () => {
    expect(firstWeekdayOf(2026, 11)).toBe(0); // 2026-11-01은 일요일
    expect(firstWeekdayOf(2026, 12)).toBe(2); // 2026-12-01은 화요일
  });

  it('YYYY-MM-DD를 만든다', () => {
    expect(toDateString(2026, 3, 5)).toBe('2026-03-05');
    expect(toDateString(2026, 12, 31)).toBe('2026-12-31');
  });
});
