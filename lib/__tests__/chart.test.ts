import { barRatio, maxOf } from '@/lib/chart';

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
