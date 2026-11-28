import { formatAmountInput, formatAxisAmount, formatMoney, formatMoneyCompact } from '@/lib/format';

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

describe('formatAmountInput', () => {
  it('천 단위마다 쉼표를 넣는다', () => {
    expect(formatAmountInput('5')).toBe('5');
    expect(formatAmountInput('500')).toBe('500');
    expect(formatAmountInput('5000')).toBe('5,000');
    expect(formatAmountInput('50000')).toBe('50,000');
    expect(formatAmountInput('1234567')).toBe('1,234,567');
  });

  it('이미 쉼표가 있어도 다시 맞춘다 (지우거나 중간에 입력한 경우)', () => {
    expect(formatAmountInput('50,000')).toBe('50,000');
    expect(formatAmountInput('5,0000')).toBe('50,000');
    expect(formatAmountInput('50,00')).toBe('5,000');
  });

  it('숫자가 아닌 글자와 소수점은 지운다', () => {
    expect(formatAmountInput('12abc')).toBe('12');
    expect(formatAmountInput('1.5')).toBe('15');
    expect(formatAmountInput('-300')).toBe('300');
    expect(formatAmountInput('abc')).toBe('');
    expect(formatAmountInput('')).toBe('');
  });

  it('맨 앞의 0은 없애되 0 하나는 남긴다', () => {
    expect(formatAmountInput('007')).toBe('7');
    expect(formatAmountInput('0')).toBe('0');
    expect(formatAmountInput('000')).toBe('0');
  });

  it('15자리를 넘으면 잘라 안전한 정수 범위를 지킨다', () => {
    expect(formatAmountInput('1234567890123456789')).toBe('123,456,789,012,345');
  });
});

describe('formatAxisAmount', () => {
  it('1만 원 미만은 원 단위 그대로 보여준다', () => {
    expect(formatAxisAmount(0)).toBe('0원');
    expect(formatAxisAmount(5000)).toBe('5,000원');
    expect(formatAxisAmount(9999)).toBe('9,999원');
  });

  it('1만 원 이상 1억 미만은 만 단위로 반올림한다', () => {
    expect(formatAxisAmount(10000)).toBe('1만');
    expect(formatAxisAmount(725150)).toBe('73만');
    expect(formatAxisAmount(1234567)).toBe('123만');
    expect(formatAxisAmount(12000000)).toBe('1,200만');
  });

  it('1억 이상은 억 단위로 소수 첫째 자리까지 버림한다', () => {
    expect(formatAxisAmount(100000000)).toBe('1억');
    expect(formatAxisAmount(123456789)).toBe('1.2억');
    expect(formatAxisAmount(250000000)).toBe('2.5억');
  });
});
