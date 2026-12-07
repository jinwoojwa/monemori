import { getDatabase } from '@/lib/database';
import { isSatisfaction } from '@/lib/satisfaction';
import { shiftMonth } from '@/lib/month';
import {
  validateBudget,
  validateSubscriptionInput,
  validateTransactionInput,
  type SubscriptionInput,
  type TransactionInput,
} from '@/lib/validation';
import type { CategoryTotal, DayExpense, MonthlySummary, Satisfaction, SatisfactionRow, MonthlyTotal, Subscription, SubscriptionBackup, Transaction, TransactionType } from '@/types/domain';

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
  /** 이 중 하나라도 일치하는 카테고리(여러 개 선택). 비어 있으면 거르지 않는다. */
  categories?: string[];
  /** YYYY-MM */
  month?: string;
  limit?: number;
};

export async function listTransactions(filter: TransactionFilter = {}) {
  const database = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (filter.type) { conditions.push('type = ?'); params.push(filter.type); }
  if (filter.categories?.length) {
    conditions.push(`category IN (${filter.categories.map(() => '?').join(', ')})`);
    params.push(...filter.categories);
  }
  if (filter.month) { conditions.push('substr(occurred_at, 1, 7) = ?'); params.push(filter.month); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = await database.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions ${where} ORDER BY occurred_at DESC, id DESC LIMIT ?`,
    ...params,
    filter.limit ?? 100,
  );
  return rows.map(toTransaction);
}

/** 내보내기용 내역 전체(월 지정 시 해당 월만). 개수 제한 없이 날짜 오름차순으로 돌려준다. */
export async function listTransactionsForExport(month?: string) {
  const database = await getDatabase();
  const rows = month
    ? await database.getAllAsync<TransactionRow>(
        'SELECT * FROM transactions WHERE substr(occurred_at, 1, 7) = ? ORDER BY occurred_at, id',
        month,
      )
    : await database.getAllAsync<TransactionRow>('SELECT * FROM transactions ORDER BY occurred_at, id');
  return rows.map(toTransaction);
}

/** 내역이 한 건이라도 있는 월(YYYY-MM)을 최신순으로. 월 선택 시트에서 기록이 있는 달을 표시하는 데 쓴다. */
export async function listTransactionMonths() {
  const database = await getDatabase();
  const rows = await database.getAllAsync<{ month: string }>(
    'SELECT DISTINCT substr(occurred_at, 1, 7) AS month FROM transactions ORDER BY month DESC',
  );
  return rows.map((row) => row.month);
}

export function listRecentTransactions(limit = 20) {
  return listTransactions({ limit });
}

/** 내역에 쓰인 카테고리 이름(중복 없이, 가나다순). type을 주면 해당 유형의 내역에 쓰인 것만. */
export async function listTransactionCategories(type?: TransactionType) {
  const database = await getDatabase();
  const rows = type
    ? await database.getAllAsync<{ category: string }>(
        'SELECT DISTINCT category FROM transactions WHERE type = ? ORDER BY category',
        type,
      )
    : await database.getAllAsync<{ category: string }>('SELECT DISTINCT category FROM transactions ORDER BY category');
  return rows.map((row) => row.category);
}

function normalizeInput(input: TransactionInput) {
  const error = validateTransactionInput(input);
  if (error) throw new Error(error);
  const memo = input.memo?.trim();
  return { ...input, category: input.category.trim(), memo: memo ? memo : null, satisfaction: input.satisfaction ?? null };
}

export async function addTransaction(input: TransactionInput) {
  const value = normalizeInput(input);
  const database = await getDatabase();
  return database.runAsync(
    'INSERT INTO transactions (amount, type, category, memo, satisfaction, occurred_at) VALUES (?, ?, ?, ?, ?, ?)',
    value.amount, value.type, value.category, value.memo, value.satisfaction, value.occurredAt,
  );
}

/** 수정된 행이 있으면 true, 해당 id가 없으면 false. */
export async function updateTransaction(id: number, input: TransactionInput) {
  const value = normalizeInput(input);
  const database = await getDatabase();
  const result = await database.runAsync(
    'UPDATE transactions SET amount = ?, type = ?, category = ?, memo = ?, satisfaction = ?, occurred_at = ? WHERE id = ?',
    value.amount, value.type, value.category, value.memo, value.satisfaction, value.occurredAt, id,
  );
  return result.changes > 0;
}

/** 삭제된 행이 있으면 true, 해당 id가 없으면 false. */
export async function deleteTransaction(id: number) {
  const database = await getDatabase();
  const result = await database.runAsync('DELETE FROM transactions WHERE id = ?', id);
  return result.changes > 0;
}

type SubscriptionRow = {
  id: number;
  name: string;
  amount: number;
  billingDay: number;
  category: string;
  isActive: number;
  createdAt: string;
};

export type ImportResult = { imported: number; skipped: number };
export type BackupResult = ImportResult & { subscriptionsImported: number; subscriptionsSkipped: number };

/**
 * 내역과 고정지출을 한 번에 가져온다(전체 성공 또는 전체 롤백). 이미 같은 내역(날짜·유형·카테고리·금액·메모)이나
 * 같은 고정지출(이름·금액·결제일·카테고리)이 있으면 파일 안의 개수가 기존 개수를 넘는 만큼만 추가하므로
 * 같은 파일을 다시 가져와도 중복되지 않는다. 이미 있는 고정지출의 상태(사용 중·해지됨)는 덮어쓰지 않는다.
 * 고정지출은 파일의 등록일로 복원해, 복원해도 과거 월의 고정지출 합계가 달라지지 않는다.
 */
export async function importBackup(inputs: TransactionInput[], subscriptionInputs: SubscriptionBackup[] = []): Promise<BackupResult> {
  const values = inputs.map(normalizeInput);
  const subscriptions = subscriptionInputs.map((backup) => {
    const value = normalizeSubscription({ name: backup.name, amount: backup.amount, billingDay: backup.billingDay, category: backup.category });
    return { ...value, isActive: backup.isActive, createdAt: backup.createdAt };
  });
  const database = await getDatabase();
  const key = (date: string, type: string, category: string, amount: number, memo: string | null) =>
    JSON.stringify([date, type, category, amount, memo ?? '']);
  const subscriptionKey = (name: string, amount: number, billingDay: number, category: string) => JSON.stringify([name, amount, billingDay, category]);

  const existing = new Map<string, number>();
  const rows = await database.getAllAsync<TransactionRow>('SELECT * FROM transactions');
  for (const row of rows) {
    const k = key(row.occurred_at, row.type, row.category, row.amount, row.memo);
    existing.set(k, (existing.get(k) ?? 0) + 1);
  }
  const existingSubscriptions = new Map<string, number>();
  const subscriptionRows = await database.getAllAsync<{ name: string; amount: number; billing_day: number; category: string }>(
    'SELECT name, amount, billing_day, category FROM subscriptions',
  );
  for (const row of subscriptionRows) {
    const k = subscriptionKey(row.name, row.amount, row.billing_day, row.category);
    existingSubscriptions.set(k, (existingSubscriptions.get(k) ?? 0) + 1);
  }

  let imported = 0;
  let subscriptionsImported = 0;
  await database.execAsync('BEGIN TRANSACTION;');
  try {
    for (const value of values) {
      const k = key(value.occurredAt, value.type, value.category, value.amount, value.memo);
      const remaining = existing.get(k) ?? 0;
      if (remaining > 0) {
        existing.set(k, remaining - 1);
        continue;
      }
      await database.runAsync(
        'INSERT INTO transactions (amount, type, category, memo, satisfaction, occurred_at) VALUES (?, ?, ?, ?, ?, ?)',
        value.amount, value.type, value.category, value.memo, value.satisfaction, value.occurredAt,
      );
      imported++;
    }
    for (const value of subscriptions) {
      const k = subscriptionKey(value.name, value.amount, value.billingDay, value.category);
      const remaining = existingSubscriptions.get(k) ?? 0;
      if (remaining > 0) {
        existingSubscriptions.set(k, remaining - 1);
        continue;
      }
      await database.runAsync(
        'INSERT INTO subscriptions (name, amount, billing_day, category, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        value.name, value.amount, value.billingDay, value.category, value.isActive ? 1 : 0, `${value.createdAt} 00:00:00`,
      );
      subscriptionsImported++;
    }
    await database.execAsync('COMMIT;');
  } catch (error) {
    await database.execAsync('ROLLBACK;').catch(() => undefined);
    throw error;
  }
  return { imported, skipped: values.length - imported, subscriptionsImported, subscriptionsSkipped: subscriptions.length - subscriptionsImported };
}

/** 내역만 가져온다(고정지출 없이 importBackup을 부른다). */
export async function importTransactions(inputs: TransactionInput[]): Promise<ImportResult> {
  const { imported, skipped } = await importBackup(inputs);
  return { imported, skipped };
}

export async function listSubscriptions() {
  const database = await getDatabase();
  const rows = await database.getAllAsync<SubscriptionRow>(
    `SELECT id, name, amount, billing_day as billingDay, category,
      is_active as isActive, created_at as createdAt FROM subscriptions ORDER BY billing_day, id`,
  );
  return rows.map((row): Subscription => ({ ...row, isActive: row.isActive === 1 }));
}

/**
 * 백업(내보내기)용 고정지출. month를 주면 그 달 합계에 들어가는 항목(사용 중이고 등록한 달이 그 달 이전이거나 같은 달)만,
 * 생략하면 해지된 것까지 전부. 등록일 순서로 돌려준다.
 */
export async function listSubscriptionsForExport(month?: string) {
  const database = await getDatabase();
  const select = `SELECT id, name, amount, billing_day as billingDay, category, is_active as isActive, created_at as createdAt FROM subscriptions`;
  const rows = month
    ? await database.getAllAsync<SubscriptionRow>(`${select} WHERE is_active = 1 AND substr(created_at, 1, 7) <= ? ORDER BY created_at, id`, month)
    : await database.getAllAsync<SubscriptionRow>(`${select} ORDER BY created_at, id`);
  return rows.map((row): Subscription => ({ ...row, isActive: row.isActive === 1 }));
}

function normalizeSubscription(input: SubscriptionInput) {
  const error = validateSubscriptionInput(input);
  if (error) throw new Error(error);
  const category = input.category?.trim();
  return { ...input, name: input.name.trim(), category: category ? category : '구독' };
}

export async function addSubscription(input: SubscriptionInput) {
  const value = normalizeSubscription(input);
  const database = await getDatabase();
  return database.runAsync(
    'INSERT INTO subscriptions (name, amount, billing_day, category) VALUES (?, ?, ?, ?)',
    value.name, value.amount, value.billingDay, value.category,
  );
}

/** 수정된 행이 있으면 true, 해당 id가 없으면 false. input.isActive를 주면 활성 상태도 바꾸고, 비우면 그대로 둔다. */
export async function updateSubscription(id: number, input: SubscriptionInput) {
  const value = normalizeSubscription(input);
  const database = await getDatabase();
  const result =
    value.isActive === undefined
      ? await database.runAsync(
          'UPDATE subscriptions SET name = ?, amount = ?, billing_day = ?, category = ? WHERE id = ?',
          value.name, value.amount, value.billingDay, value.category, id,
        )
      : await database.runAsync(
          'UPDATE subscriptions SET name = ?, amount = ?, billing_day = ?, category = ?, is_active = ? WHERE id = ?',
          value.name, value.amount, value.billingDay, value.category, value.isActive ? 1 : 0, id,
        );
  return result.changes > 0;
}

/** 구독을 해지(비활성)하거나 다시 활성화한다. 해당 id가 없으면 false. */
export async function setSubscriptionActive(id: number, isActive: boolean) {
  const database = await getDatabase();
  const result = await database.runAsync(
    'UPDATE subscriptions SET is_active = ? WHERE id = ?',
    isActive ? 1 : 0, id,
  );
  return result.changes > 0;
}

/** 삭제된 행이 있으면 true, 해당 id가 없으면 false. */
export async function deleteSubscription(id: number) {
  const database = await getDatabase();
  const result = await database.runAsync('DELETE FROM subscriptions WHERE id = ?', id);
  return result.changes > 0;
}

/** 해당 월의 유형별 카테고리 합계를 금액이 큰 순으로 돌려준다. 구독 고정비는 포함하지 않는다. */
export async function categoryBreakdown(month: string, type: TransactionType): Promise<CategoryTotal[]> {
  const database = await getDatabase();
  return database.getAllAsync<CategoryTotal>(
    `SELECT category, SUM(amount) as total, COUNT(*) as count FROM transactions
     WHERE type = ? AND substr(occurred_at, 1, 7) = ?
     GROUP BY category ORDER BY total DESC, category`,
    type,
    month,
  );
}

/** endMonth를 마지막으로 하는 최근 count개월의 월별 수입·지출 합계(오래된 달부터). 내역이 없는 달은 0. */
export async function monthlyTotals(endMonth: string, count = 6): Promise<MonthlyTotal[]> {
  const months = Array.from({ length: count }, (_, i) => shiftMonth(endMonth, i - (count - 1)));
  const database = await getDatabase();
  const rows = await database.getAllAsync<{ month: string; type: TransactionType; total: number }>(
    `SELECT substr(occurred_at, 1, 7) as month, type, SUM(amount) as total FROM transactions
     WHERE substr(occurred_at, 1, 7) BETWEEN ? AND ?
     GROUP BY month, type`,
    months[0],
    endMonth,
  );
  return months.map((month) => ({
    month,
    income: rows.find((r) => r.month === month && r.type === 'income')?.total ?? 0,
    expense: rows.find((r) => r.month === month && r.type === 'expense')?.total ?? 0,
  }));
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
  // 해지 이력은 저장하지 않으므로 과거 월도 현재 활성인 구독 기준이다. 등록 월 이전의 달은 제외한다.
  const subscription = await database.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) as total FROM subscriptions
     WHERE is_active = 1 AND substr(created_at, 1, 7) <= ?`,
    month,
  );
  return { income: row?.income ?? 0, expense: row?.expense ?? 0, subscriptionExpense: subscription?.total ?? 0 };
}

const MONTHLY_BUDGET_KEY = 'monthly_budget';

/** 매월 동일하게 적용하는 월 예산(원). 설정하지 않았으면 null. */
export async function getMonthlyBudget(): Promise<number | null> {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    MONTHLY_BUDGET_KEY,
  );
  if (!row) return null;
  const value = Number(row.value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** 월 예산을 저장한다. 양의 정수가 아니면 예외를 던진다. */
export async function setMonthlyBudget(amount: number) {
  const error = validateBudget(amount);
  if (error) throw new Error(error);
  const database = await getDatabase();
  await database.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    MONTHLY_BUDGET_KEY,
    String(amount),
  );
}

/** 해당 월 지출 내역의 일별 합계와 건수(일 오름차순). 지출이 없는 날은 포함하지 않는다. 고정지출은 포함하지 않는다. */
export async function monthlyExpenseDays(month: string): Promise<DayExpense[]> {
  const database = await getDatabase();
  return database.getAllAsync<DayExpense>(
    `SELECT CAST(substr(occurred_at, 9, 2) AS INTEGER) AS day, SUM(amount) AS total, COUNT(*) AS count
     FROM transactions WHERE type = 'expense' AND substr(occurred_at, 1, 7) = ?
     GROUP BY day ORDER BY day`,
    month,
  );
}

/** 해당 월 지출 내역을 만족도·카테고리별로 합친다. 평가하지 않은 지출은 satisfaction이 null. 수입·고정지출은 포함하지 않는다. */
export async function monthlySatisfactionRows(month: string): Promise<SatisfactionRow[]> {
  const database = await getDatabase();
  return database.getAllAsync<SatisfactionRow>(
    `SELECT satisfaction, category, SUM(amount) AS total, COUNT(*) AS count
     FROM transactions WHERE type = 'expense' AND substr(occurred_at, 1, 7) = ?
     GROUP BY satisfaction, category`,
    month,
  );
}

/** 해당 월에 아직 만족도를 평가하지 않은 지출을 최신순으로 limit건까지. 수입은 포함하지 않는다. */
export async function listUnratedExpenses(month: string, limit = 20) {
  const database = await getDatabase();
  const rows = await database.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE type = 'expense' AND satisfaction IS NULL AND substr(occurred_at, 1, 7) = ?
     ORDER BY occurred_at DESC, id DESC LIMIT ?`,
    month,
    limit,
  );
  return rows.map(toTransaction);
}

/** 해당 월에 아직 만족도를 평가하지 않은 지출의 건수. */
export async function countUnratedExpenses(month: string) {
  const database = await getDatabase();
  const row = await database.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM transactions WHERE type = 'expense' AND satisfaction IS NULL AND substr(occurred_at, 1, 7) = ?",
    month,
  );
  return row?.count ?? 0;
}

/**
 * 지출 하나의 만족도만 바꾼다(돌아보기용, 다른 값은 그대로). null이면 미평가로 되돌린다.
 * 지출이 아니거나 없는 id면 false. 만족도가 1~4도 null도 아니면 예외를 던진다.
 */
export async function setTransactionSatisfaction(id: number, satisfaction: Satisfaction | null) {
  if (satisfaction !== null && !isSatisfaction(satisfaction)) throw new Error('만족도는 아쉬워요, 보통이에요, 만족해요, 어쩔 수 없어요 중 하나여야 합니다.');
  const database = await getDatabase();
  const result = await database.runAsync("UPDATE transactions SET satisfaction = ? WHERE id = ? AND type = 'expense'", satisfaction, id);
  return result.changes > 0;
}
