import { getDatabase } from '@/lib/database';
import { validateTransactionInput, type TransactionInput } from '@/lib/validation';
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

export type TransactionFilter = {
  type?: TransactionType;
  category?: string;
  /** YYYY-MM */
  month?: string;
  limit?: number;
};

export async function listTransactions(filter: TransactionFilter = {}) {
  const database = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (filter.type) { conditions.push('type = ?'); params.push(filter.type); }
  if (filter.category) { conditions.push('category = ?'); params.push(filter.category); }
  if (filter.month) { conditions.push('substr(occurred_at, 1, 7) = ?'); params.push(filter.month); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await database.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions ${where} ORDER BY occurred_at DESC, id DESC LIMIT ?`,
    ...params,
    filter.limit ?? 100,
  );
  return rows.map(toTransaction);
}

export function listRecentTransactions(limit = 20) {
  return listTransactions({ limit });
}

export async function listTransactionCategories() {
  const database = await getDatabase();
  const rows = await database.getAllAsync<{ category: string }>(
    'SELECT DISTINCT category FROM transactions ORDER BY category',
  );
  return rows.map((row) => row.category);
}

function normalizeInput(input: TransactionInput) {
  const error = validateTransactionInput(input);
  if (error) throw new Error(error);
  const memo = input.memo?.trim();
  return { ...input, category: input.category.trim(), memo: memo ? memo : null };
}

export async function addTransaction(input: TransactionInput) {
  const value = normalizeInput(input);
  const database = await getDatabase();
  return database.runAsync(
    'INSERT INTO transactions (amount, type, category, memo, occurred_at) VALUES (?, ?, ?, ?, ?)',
    value.amount, value.type, value.category, value.memo, value.occurredAt,
  );
}

/** 수정된 행이 있으면 true, 해당 id가 없으면 false. */
export async function updateTransaction(id: number, input: TransactionInput) {
  const value = normalizeInput(input);
  const database = await getDatabase();
  const result = await database.runAsync(
    'UPDATE transactions SET amount = ?, type = ?, category = ?, memo = ?, occurred_at = ? WHERE id = ?',
    value.amount, value.type, value.category, value.memo, value.occurredAt, id,
  );
  return result.changes > 0;
}

/** 삭제된 행이 있으면 true, 해당 id가 없으면 false. */
export async function deleteTransaction(id: number) {
  const database = await getDatabase();
  const result = await database.runAsync('DELETE FROM transactions WHERE id = ?', id);
  return result.changes > 0;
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
