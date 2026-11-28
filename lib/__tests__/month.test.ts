import { currentMonth, formatMonthLabel, isFutureMonth, shiftMonth, toMonth, yearOf } from '@/lib/month';

describe('shiftMonth', () => {
  it('월을 앞뒤로 이동한다', () => {
    expect(shiftMonth('2026-11', -1)).toBe('2026-10');
    expect(shiftMonth('2026-11', 1)).toBe('2026-12');
  });

  it('연도 경계를 넘어 이동한다', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-11', -23)).toBe('2024-12');
    expect(shiftMonth('2026-11', 0)).toBe('2026-11');
  });
});

describe('currentMonth', () => {
  it('로컬 시간대 기준 월을 돌려준다', () => {
    expect(currentMonth(new Date(2026, 10, 30, 23, 59))).toBe('2026-11');
    expect(currentMonth(new Date(2026, 0, 1, 0, 30))).toBe('2026-01');
  });
});

describe('isFutureMonth', () => {
  const now = new Date(2026, 10, 15);

  it('현재 월 이전과 현재 월은 미래가 아니다', () => {
    expect(isFutureMonth('2026-10', now)).toBe(false);
    expect(isFutureMonth('2026-11', now)).toBe(false);
    expect(isFutureMonth('2025-12', now)).toBe(false);
  });

  it('현재 월 이후는 미래다 (연도 경계 포함)', () => {
    expect(isFutureMonth('2026-12', now)).toBe(true);
    expect(isFutureMonth('2027-01', now)).toBe(true);
  });
});

describe('yearOf / toMonth', () => {
  it('YYYY-MM에서 연도를 뽑고, 연도와 월로 YYYY-MM을 만든다', () => {
    expect(yearOf('2026-11')).toBe(2026);
    expect(toMonth(2026, 3)).toBe('2026-03');
    expect(toMonth(2026, 12)).toBe('2026-12');
    expect(toMonth(999, 1)).toBe('0999-01');
  });
});

describe('formatMonthLabel', () => {
  it('월은 0을 채우지 않고 "2026년 9월"로 표시한다', () => {
    expect(formatMonthLabel('2026-09')).toBe('2026년 9월');
    expect(formatMonthLabel('2026-11')).toBe('2026년 11월');
    expect(formatMonthLabel('2027-01')).toBe('2027년 1월');
  });
});
