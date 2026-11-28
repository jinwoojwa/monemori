import { barRatio, budgetUsage, budgetUsageLabel, maxOf } from '@/lib/chart';

describe('barRatio', () => {
  it('최대값 대비 비율을 0~1로 돌려준다', () => {
    expect(barRatio(50, 100)).toBe(0.5);
    expect(barRatio(100, 100)).toBe(1);
    expect(barRatio(0, 100)).toBe(0);
  });

  it('최대값이 0이거나 값이 음수·비정상이면 0', () => {
    expect(barRatio(10, 0)).toBe(0);
    expect(barRatio(-5, 100)).toBe(0);
    expect(barRatio(NaN, 100)).toBe(0);
  });

  it('최대값을 넘으면 1로 제한한다', () => {
    expect(barRatio(150, 100)).toBe(1);
  });
});

describe('maxOf', () => {
  it('최대값을 돌려주고 비어 있거나 모두 0이면 0', () => {
    expect(maxOf([3, 9, 5])).toBe(9);
    expect(maxOf([])).toBe(0);
    expect(maxOf([0, 0])).toBe(0);
  });
});

describe('budgetUsage', () => {
  it('예산 안이면 비율·퍼센트·남은 금액을 계산한다', () => {
    expect(budgetUsage(250000, 1000000)).toEqual({ ratio: 0.25, percent: 25, over: false, remaining: 750000 });
  });

  it('예산을 넘기면 비율은 1에서 멈추고 퍼센트는 100을 넘으며 남은 금액은 음수다', () => {
    expect(budgetUsage(1500000, 1000000)).toEqual({ ratio: 1, percent: 150, over: true, remaining: -500000 });
  });

  it('예산과 정확히 같으면 100%이고 초과가 아니다', () => {
    expect(budgetUsage(1000000, 1000000)).toMatchObject({ percent: 100, over: false, remaining: 0 });
  });

  it('지출이 0이면 0%다', () => {
    expect(budgetUsage(0, 1000000)).toMatchObject({ ratio: 0, percent: 0 });
  });
});

describe('budgetUsageLabel', () => {
  it('예산 안이면 퍼센트를, 정확히 다 쓰면 100%를, 넘기면 100%+를 돌려준다', () => {
    expect(budgetUsageLabel(budgetUsage(250000, 1000000))).toBe('25%');
    expect(budgetUsageLabel(budgetUsage(1000000, 1000000))).toBe('100%');
    expect(budgetUsageLabel(budgetUsage(1000001, 1000000))).toBe('100%+');
    expect(budgetUsageLabel(budgetUsage(15000000, 1000000))).toBe('100%+');
  });
});
