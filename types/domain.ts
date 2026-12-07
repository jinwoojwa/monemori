export type TransactionType = 'income' | 'expense';

/** 지출 만족도: 1 아쉬워요, 2 보통이에요, 3 만족해요. 수입과 아직 평가하지 않은 지출은 null. */
/** 지출 만족도: 1 아쉬워요, 2 보통이에요, 3 만족해요, 4 어쩔 수 없어요(줄일 수 없는 필수 지출). */
export type Satisfaction = 1 | 2 | 3 | 4;

export type Transaction = {
  id: number;
  amount: number;
  type: TransactionType;
  category: string;
  memo: string | null;
  satisfaction: Satisfaction | null;
  occurredAt: string;
  createdAt: string;
};

export type Subscription = {
  id: number;
  name: string;
  amount: number;
  billingDay: number;
  category: string;
  isActive: boolean;
  createdAt: string;
};

/** CSV 백업에 담는 고정지출 한 건. createdAt은 등록일(YYYY-MM-DD)로, 복원해도 과거 월 합계가 달라지지 않게 함께 저장한다. */
export type SubscriptionBackup = {
  name: string;
  amount: number;
  billingDay: number;
  category: string;
  isActive: boolean;
  createdAt: string;
};

export type MonthlySummary = {
  income: number;
  expense: number;
  subscriptionExpense: number;
};

export type CategoryTotal = {
  category: string;
  total: number;
  count: number;
};

/** 한 달 중 하루의 지출 합계와 건수. 지출이 없는 날은 목록에 없다. */
export type DayExpense = {
  day: number;
  total: number;
  count: number;
};

/** 한 달 지출을 만족도·카테고리별로 합친 한 줄. 평가하지 않은 지출은 satisfaction이 null. */
export type SatisfactionRow = {
  satisfaction: Satisfaction | null;
  category: string;
  total: number;
  count: number;
};

export type MonthlyTotal = {
  month: string;
  income: number;
  expense: number;
};
