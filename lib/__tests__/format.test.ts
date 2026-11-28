import { formatMoney, formatMoneyCompact } from '@/lib/format';

describe('formatMoney', () => {
  it('천 단위 쉼표와 원을 붙인다', () => {
    expect(formatMoney(0)).toBe('0원');
    expect(formatMoney(12000)).toBe('12,000원');
    expect(formatMoney(-5000)).toBe('-5,000원');
  });
});

describe('formatMoneyCompact', () => {
  it('1억 미만은 전체 금액을 그대로 보여준다', () => {
    expect(formatMoneyCompact(99999999)).toBe('99,999,999원');
    expect(formatMoneyCompact(-99999999)).toBe('-99,999,999원');
  });

  it('1억 이상은 소수 첫째 자리까지 버림해 억 단위로 줄인다', () => {
    expect(formatMoneyCompact(100000000)).toBe('1억원');
    expect(formatMoneyCompact(123456789)).toBe('1.2억원');
    expect(formatMoneyCompact(199999999)).toBe('1.9억원');
    expect(formatMoneyCompact(1230000000)).toBe('12.3억원');
    expect(formatMoneyCompact(123400000000)).toBe('1,234억원');
  });

  it('음수는 앞에 -를 붙인다', () => {
    expect(formatMoneyCompact(-250000000)).toBe('-2.5억원');
  });

  it('1조 이상은 조 단위로 줄인다', () => {
    expect(formatMoneyCompact(1000000000000)).toBe('1조원');
    expect(formatMoneyCompact(2560000000000)).toBe('2.5조원');
  });
});
