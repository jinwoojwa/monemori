import { loadModulesWithFreshDatabase } from '@/lib/testing/fakeSqlite';

describe('transactions', () => {
  it('추가한 내역을 camelCase 도메인 객체로 최신순 조회한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 5000, type: 'expense', category: '식비', memo: '점심', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 3000, type: 'expense', category: '교통', occurredAt: '2026-11-03' });

    const list = await repositories.listRecentTransactions();

    expect(list.map((t) => t.category)).toEqual(['교통', '식비']);
    expect(list[1]).toMatchObject({ amount: 5000, memo: '점심', occurredAt: '2026-11-01' });
    expect(list[0].memo).toBeNull();
  });

  it('limit 만큼만 조회한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    for (let day = 1; day <= 3; day++) {
      await repositories.addTransaction({ amount: 100, type: 'income', category: '용돈', occurredAt: `2026-11-0${day}` });
    }
    expect(await repositories.listRecentTransactions(2)).toHaveLength(2);
  });
});

describe('monthlySummary', () => {
  it('해당 월의 수입과 지출만 합산한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 1000000, type: 'income', category: '급여', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 20000, type: 'expense', category: '식비', occurredAt: '2026-11-10' });
    await repositories.addTransaction({ amount: 99999, type: 'expense', category: '식비', occurredAt: '2026-10-31' });

    expect(await repositories.monthlySummary('2026-11')).toEqual({
      income: 1000000,
      expense: 20000,
      subscriptionExpense: 0,
    });
  });

  it('내역이 없으면 0을 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    expect(await repositories.monthlySummary('2026-11')).toEqual({ income: 0, expense: 0, subscriptionExpense: 0 });
  });

  it('활성 구독의 금액을 구독 지출로 합산한다', async () => {
    const { database, repositories } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day, is_active) VALUES ('A', 10000, 5, 1)");
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day, is_active) VALUES ('B', 5000, 10, 0)");

    expect((await repositories.monthlySummary('2026-11')).subscriptionExpense).toBe(10000);
  });
});

describe('listSubscriptions', () => {
  it('결제일 순으로 camelCase 필드를 돌려준다', async () => {
    const { database, repositories } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day) VALUES ('늦음', 1000, 25)");
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day) VALUES ('이름', 2000, 3)");

    const list = await repositories.listSubscriptions();

    expect(list.map((s) => s.name)).toEqual(['이름', '늦음']);
    expect(list[0]).toMatchObject({ billingDay: 3, category: '구독' });
  });
});
