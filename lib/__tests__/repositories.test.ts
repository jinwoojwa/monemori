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

describe('addTransaction 검증', () => {
  const valid = { amount: 1000, type: 'expense', category: '식비', occurredAt: '2026-11-01' } as const;

  it.each([
    ['금액 0', { ...valid, amount: 0 }],
    ['소수 금액', { ...valid, amount: 10.5 }],
    ['빈 카테고리', { ...valid, category: '   ' }],
    ['잘못된 날짜', { ...valid, occurredAt: '2026-02-30' }],
  ])('%s는 저장하지 않고 예외를 던진다', async (_name, input) => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await expect(repositories.addTransaction(input)).rejects.toThrow();
    expect(await repositories.listTransactions()).toHaveLength(0);
  });

  it('카테고리와 메모의 공백을 정리하고 빈 메모는 null로 저장한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ ...valid, category: '  식비 ', memo: '   ' });
    const [saved] = await repositories.listTransactions();
    expect(saved.category).toBe('식비');
    expect(saved.memo).toBeNull();
  });
});

describe('updateTransaction', () => {
  it('내용을 수정하고 true를 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const { lastInsertRowId } = await repositories.addTransaction({ amount: 1000, type: 'expense', category: '식비', occurredAt: '2026-11-01' });

    const updated = await repositories.updateTransaction(lastInsertRowId, {
      amount: 2500, type: 'income', category: '용돈', memo: '수정', occurredAt: '2026-11-05',
    });

    expect(updated).toBe(true);
    const [row] = await repositories.listTransactions();
    expect(row).toMatchObject({ id: lastInsertRowId, amount: 2500, type: 'income', category: '용돈', memo: '수정', occurredAt: '2026-11-05' });
  });

  it('없는 id는 false, 잘못된 입력은 예외', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const input = { amount: 1000, type: 'expense', category: '식비', occurredAt: '2026-11-01' } as const;
    expect(await repositories.updateTransaction(999, input)).toBe(false);
    await expect(repositories.updateTransaction(1, { ...input, amount: -1 })).rejects.toThrow();
  });
});

describe('deleteTransaction', () => {
  it('내역을 삭제하고 true, 이미 없으면 false', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const { lastInsertRowId } = await repositories.addTransaction({ amount: 1000, type: 'expense', category: '식비', occurredAt: '2026-11-01' });

    expect(await repositories.deleteTransaction(lastInsertRowId)).toBe(true);
    expect(await repositories.listTransactions()).toHaveLength(0);
    expect(await repositories.deleteTransaction(lastInsertRowId)).toBe(false);
  });
});

describe('listTransactions 필터', () => {
  async function seed() {
    const loaded = await loadModulesWithFreshDatabase();
    const { addTransaction } = loaded.repositories;
    await addTransaction({ amount: 1000, type: 'expense', category: '식비', occurredAt: '2026-11-01' });
    await addTransaction({ amount: 2000, type: 'expense', category: '교통', occurredAt: '2026-11-02' });
    await addTransaction({ amount: 3000000, type: 'income', category: '급여', occurredAt: '2026-11-03' });
    await addTransaction({ amount: 4000, type: 'expense', category: '식비', occurredAt: '2026-10-30' });
    return loaded.repositories;
  }

  it('유형으로 거른다', async () => {
    const repo = await seed();
    const list = await repo.listTransactions({ type: 'income' });
    expect(list.map((t) => t.category)).toEqual(['급여']);
  });

  it('카테고리로 거른다', async () => {
    const repo = await seed();
    const list = await repo.listTransactions({ category: '식비' });
    expect(list.map((t) => t.amount)).toEqual([1000, 4000]);
  });

  it('월로 거른다', async () => {
    const repo = await seed();
    const list = await repo.listTransactions({ month: '2026-10' });
    expect(list.map((t) => t.occurredAt)).toEqual(['2026-10-30']);
  });

  it('필터를 조합하면 모두 만족하는 내역만 돌려준다', async () => {
    const repo = await seed();
    const list = await repo.listTransactions({ type: 'expense', category: '식비', month: '2026-11' });
    expect(list.map((t) => t.amount)).toEqual([1000]);
  });

  it('일치하는 내역이 없으면 빈 배열', async () => {
    const repo = await seed();
    expect(await repo.listTransactions({ category: '없음' })).toEqual([]);
  });
});

describe('listTransactionCategories', () => {
  it('중복 없이 이름순으로 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    for (const category of ['식비', '교통', '식비']) {
      await repositories.addTransaction({ amount: 100, type: 'expense', category, occurredAt: '2026-11-01' });
    }
    expect(await repositories.listTransactionCategories()).toEqual(['교통', '식비']);
  });
});
