export type TransactionType = 'income' | 'expense';

export type Transaction = {
  id: number;
  amount: number;
  type: TransactionType;
  category: string;
  memo: string | null;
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

export type MonthlyTotal = {
  month: string;
  income: number;
  expense: number;
};
