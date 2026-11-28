/** value가 max에서 차지하는 비율(0~1). max가 0 이하이거나 값이 음수면 0. */
export function barRatio(value: number, max: number): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.min(value / max, 1);
}

/** 막대 그래프의 최대값. 항목이 없거나 모두 0이면 0. */
export function maxOf(values: number[]): number {
  return values.reduce((max, v) => (v > max ? v : max), 0);
}

export type BudgetUsage = {
  /** 도넛에 채울 비율(0~1). 예산을 넘겨도 1에서 멈춘다. */
  ratio: number;
  /** 소진율 정수 퍼센트. 예산을 넘기면 100을 넘을 수 있다. */
  percent: number;
  over: boolean;
  /** 예산에서 남은 금액. 초과하면 음수. */
  remaining: number;
};

/** 예산 대비 지출 소진율. 예산은 양수여야 한다. */
export function budgetUsage(spent: number, budget: number): BudgetUsage {
  const raw = budget > 0 ? Math.max(spent, 0) / budget : 0;
  return { ratio: Math.min(raw, 1), percent: Math.round(raw * 100), over: spent > budget, remaining: budget - spent };
}

/** 도넛 안에 쓰는 소진율 문구. 예산을 넘기면 "100%+"로 초과를 알리고, 정확히 다 쓴 경우는 "100%". */
export function budgetUsageLabel(usage: BudgetUsage): string {
  return usage.over ? '100%+' : `${usage.percent}%`;
}
