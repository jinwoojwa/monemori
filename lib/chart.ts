/** value가 max에서 차지하는 비율(0~1). max가 0 이하이거나 값이 음수면 0. */
export function barRatio(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.min(value / max, 1);
}

/** 막대 그래프의 최대값. 항목이 없거나 모두 0이면 0. */
export function maxOf(values: number[]): number {
  return values.reduce((max, v) => (v > max ? v : max), 0);
}
