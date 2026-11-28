import { isSatisfaction } from '@/lib/satisfaction';
import type { Satisfaction, TransactionType } from '@/types/domain';

export type TransactionInput = {
  amount: number;
  type: TransactionType;
  category: string;
  memo?: string;
  occurredAt: string;
  /** 지출 만족도. 수입에는 둘 수 없고, 비우면(null/undefined) 미평가다. */
  satisfaction?: Satisfaction | null;
};

/** "12,000" 같은 입력을 양의 정수로 변환한다. 유효하지 않으면 null. */
export function parseAmount(text: string): number | null {
  const normalized = text.replace(/[,\s]/g, '');
  if (!/^\d+$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** YYYY-MM-DD 형식이면서 실제로 존재하는 날짜인지 검사한다. */
export function isValidDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** YYYY-MM 형식(월 01~12)인지 검사한다. */
export function isValidMonth(text: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
}

/** 문제가 있으면 사용자에게 보여줄 한국어 메시지를, 없으면 null을 돌려준다. */
export function validateTransactionInput(input: TransactionInput): string | null {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return '금액은 1원 이상의 정수여야 합니다.';
  if (input.type !== 'income' && input.type !== 'expense') return '수입 또는 지출을 선택해 주세요.';
  if (!input.category.trim()) return '카테고리가 필요합니다.';
  if (!isValidDate(input.occurredAt)) return '날짜는 YYYY-MM-DD 형식의 실제 날짜여야 합니다.';
  if (input.satisfaction != null) {
    if (!isSatisfaction(input.satisfaction)) return '만족도는 아쉬워요, 보통이에요, 만족해요, 어쩔 수 없어요 중 하나여야 합니다.';
    if (input.type === 'income') return '수입에는 만족도를 입력할 수 없습니다.';
  }
  return null;
}

export type SubscriptionInput = {
  name: string;
  amount: number;
  billingDay: number;
  category?: string;
  /** 수정할 때만 쓴다. 주면 사용 중(true)·해지됨(false) 상태도 함께 바꾸고, 비우면 그대로 둔다. */
  isActive?: boolean;
};

/** 문제가 있으면 사용자에게 보여줄 한국어 메시지를, 없으면 null을 돌려준다. */
export function validateSubscriptionInput(input: SubscriptionInput): string | null {
  if (!input.name.trim()) return '이름을 입력해 주세요.';
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return '금액은 1원 이상의 정수여야 합니다.';
  if (!Number.isInteger(input.billingDay) || input.billingDay < 1 || input.billingDay > 31) {
    return '결제일은 1~31 사이의 정수여야 합니다.';
  }
  return null;
}

/** 기기 로컬 시간대 기준 YYYY-MM-DD. (toISOString은 UTC라 한국 새벽에 하루 어긋난다) */
export function formatLocalDate(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 월 예산 검증. 문제가 있으면 한국어 메시지를, 없으면 null을 돌려준다. */
export function validateBudget(amount: number): string | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return '예산은 1원 이상의 정수여야 합니다.';
  return null;
}
