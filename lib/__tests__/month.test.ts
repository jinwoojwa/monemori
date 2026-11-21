import { currentMonth, shiftMonth } from '@/lib/month';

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
