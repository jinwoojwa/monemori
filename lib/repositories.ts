import { getDatabase } from '@/lib/database';
import type { MonthlySummary, Subscription, Transaction, TransactionType } from '@/types/domain';

type TransactionRow = Omit<Transaction, 'occurredAt' | 'createdAt'> & {
  occurred_at: string;
  created_at: string;
};

const toTransaction = (row: TransactionRow): Transaction => ({
  ...row,
  occurredAt: row.occurred_at,
  createdAt: row.created_at,
});

export async function listRecentTransactions(limit = 20) {
  const database = await getDatabase();
  const rows = await database.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions ORDER BY occurred_at DESC, id DESC LIMIT ?',
    limit,
  );
  return rows.map(toTransaction);
}

export async function addTransaction(input: {
  amount: number; type: TransactionType; category: string; memo?: string; occurredAt: string;
}) {
  const database = await getDatabase();
  return database.runAsync(
    'INSERT INTO transactions (amount, type, category, memo, occurred_at) VALUES (?, ?, ?, ?, ?)',
    input.amount, input.type, input.category, input.memo ?? null, input.occurredAt,
  );
}

export async function listSubscriptions() {
  const database = await getDatabase();
  return database.getAllAsync<Subscription>(
    `SELECT id, name, amount, billing_day as billingDay, category,
      is_active as isActive, created_at as createdAt FROM subscriptions ORDER BY billing_day`,
  );
}

export async function monthlySummary(month: string): Promise<MonthlySummary> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ income: number | null; expense: number | null }>(
    `SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount END), 0) as income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) as expense
    FROM transactions WHERE substr(occurred_at, 1, 7) = ?`,
    month,
  );
  const subscription = await database.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) as total FROM subscriptions WHERE is_active = 1',
  );
  return { income: row?.income ?? 0, expense: row?.expense ?? 0, subscriptionExpense: subscription?.total ?? 0 };
}
