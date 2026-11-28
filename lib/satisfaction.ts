import type { Satisfaction } from '@/types/domain';

export const SATISFACTIONS: readonly Satisfaction[] = [1, 2, 3, 4];

/** 화면과 CSV에 쓰는 이름. 지출 자체를 나쁘다고 낙인찍지 않도록 부드러운 표현을 쓴다. */
export const SATISFACTION_LABELS: Record<Satisfaction, string> = {
  1: '아쉬워요',
  2: '보통이에요',
  3: '만족해요',
  4: '어쩔 수 없어요',
};

/** 비율 계산에서 빼고 따로 보는 만족도(줄일 수 없는 필수 지출). */
export const UNAVOIDABLE: Satisfaction = 4;

export function isSatisfaction(value: unknown): value is Satisfaction {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

/** CSV 등의 이름에서 만족도를 찾는다. 알 수 없는 이름이면 undefined. */
export function satisfactionFromLabel(label: string): Satisfaction | undefined {
  return SATISFACTIONS.find((value) => SATISFACTION_LABELS[value] === label.trim());
}
