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
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day, is_active, created_at) VALUES ('A', 10000, 5, 1, '2026-01-10 00:00:00')");
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day, is_active, created_at) VALUES ('B', 5000, 10, 0, '2026-01-10 00:00:00')");

    expect((await repositories.monthlySummary('2026-11')).subscriptionExpense).toBe(10000);
  });

  it('구독 등록 월 이전의 달에는 구독 지출에서 제외하고 등록 월부터 합산한다', async () => {
    const { database, repositories } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day, created_at) VALUES ('A', 10000, 5, '2026-03-15 09:00:00')");
    await db.runAsync("INSERT INTO subscriptions (name, amount, billing_day, created_at) VALUES ('B', 3000, 20, '2026-05-01 00:00:00')");

    const expense = async (month: string) => (await repositories.monthlySummary(month)).subscriptionExpense;
    expect(await expense('2026-02')).toBe(0);
    expect(await expense('2026-03')).toBe(10000);
    expect(await expense('2026-04')).toBe(10000);
    expect(await expense('2026-05')).toBe(13000);
    expect(await expense('2027-01')).toBe(13000);
  });
});

describe('importTransactions', () => {
  const row = (overrides: Partial<{ amount: number; category: string; memo: string; occurredAt: string }> = {}) => ({
    amount: 5000,
    type: 'expense' as const,
    category: '식비',
    memo: '',
    occurredAt: '2026-11-01',
    ...overrides,
  });

  it('내역을 추가하고 개수를 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const result = await repositories.importTransactions([row(), row({ category: '교통', memo: '버스' })]);

    expect(result).toEqual({ imported: 2, skipped: 0 });
    const list = await repositories.listTransactionsForExport();
    expect(list).toHaveLength(2);
    expect(list.find((t) => t.category === '교통')?.memo).toBe('버스');
    expect(list.find((t) => t.category === '식비')?.memo).toBeNull();
  });

  it('같은 파일을 다시 가져와도 중복되지 않는다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const rows = [row(), row({ category: '교통' })];
    await repositories.importTransactions(rows);

    expect(await repositories.importTransactions(rows)).toEqual({ imported: 0, skipped: 2 });
    expect(await repositories.listTransactionsForExport()).toHaveLength(2);
  });

  it('같은 내용의 내역이 여러 건이면 기존 개수를 넘는 만큼만 추가한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 5000, type: 'expense', category: '식비', occurredAt: '2026-11-01' });

    const result = await repositories.importTransactions([row(), row(), row()]);

    expect(result).toEqual({ imported: 2, skipped: 1 });
    expect(await repositories.listTransactionsForExport()).toHaveLength(3);
  });

  it('유효하지 않은 값이 하나라도 있으면 아무것도 저장하지 않는다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await expect(repositories.importTransactions([row(), row({ amount: 0 })])).rejects.toThrow();
    expect(await repositories.listTransactionsForExport()).toEqual([]);
  });

  it('저장 도중 실패하면 롤백한다', async () => {
    const { database, repositories } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();
    // 두 번째 행을 넣을 때 DB 제약 위반이 나도록 유형 CHECK를 우회할 수 없으므로, 트리거로 실패를 만든다.
    await db.execAsync(
      "CREATE TRIGGER fail_on_second BEFORE INSERT ON transactions WHEN NEW.category = '실패' BEGIN SELECT RAISE(ABORT, '강제 실패'); END;",
    );

    await expect(repositories.importTransactions([row(), row({ category: '실패' })])).rejects.toThrow('강제 실패');
    expect(await repositories.listTransactionsForExport()).toEqual([]);
  });

  it('빈 배열은 아무것도 하지 않는다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    expect(await repositories.importTransactions([])).toEqual({ imported: 0, skipped: 0 });
  });
});

describe('listTransactionsForExport', () => {
  it('개수 제한 없이 날짜 오름차순으로 돌려주고 월을 지정하면 해당 월만 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    for (let i = 0; i < 120; i++) {
      await repositories.addTransaction({ amount: 100, type: 'expense', category: '기타', occurredAt: '2026-10-15' });
    }
    await repositories.addTransaction({ amount: 300, type: 'income', category: '급여', occurredAt: '2026-11-25' });
    await repositories.addTransaction({ amount: 200, type: 'expense', category: '식비', occurredAt: '2026-11-02' });

    const all = await repositories.listTransactionsForExport();
    expect(all).toHaveLength(122);
    expect(all[0].occurredAt).toBe('2026-10-15');
    expect(all[121].occurredAt).toBe('2026-11-25');

    const november = await repositories.listTransactionsForExport('2026-11');
    expect(november.map((t) => t.occurredAt)).toEqual(['2026-11-02', '2026-11-25']);
  });

  it('내역이 없으면 빈 배열', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    expect(await repositories.listTransactionsForExport()).toEqual([]);
    expect(await repositories.listTransactionsForExport('2026-11')).toEqual([]);
  });
});

describe('categoryBreakdown', () => {
  it('해당 월·유형의 카테고리별 합계와 건수를 금액 큰 순으로 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const add = (amount: number, type: 'income' | 'expense', category: string, occurredAt: string) =>
      repositories.addTransaction({ amount, type, category, occurredAt });
    await add(5000, 'expense', '식비', '2026-11-01');
    await add(7000, 'expense', '식비', '2026-11-20');
    await add(30000, 'expense', '쇼핑', '2026-11-05');
    await add(3000, 'expense', '교통', '2026-11-06');
    await add(99999, 'expense', '식비', '2026-10-31');
    await add(2000000, 'income', '급여', '2026-11-01');

    expect(await repositories.categoryBreakdown('2026-11', 'expense')).toEqual([
      { category: '쇼핑', total: 30000, count: 1 },
      { category: '식비', total: 12000, count: 2 },
      { category: '교통', total: 3000, count: 1 },
    ]);
    expect(await repositories.categoryBreakdown('2026-11', 'income')).toEqual([
      { category: '급여', total: 2000000, count: 1 },
    ]);
  });

  it('내역이 없으면 빈 배열을 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    expect(await repositories.categoryBreakdown('2026-11', 'expense')).toEqual([]);
  });

  it('합계가 같으면 카테고리 이름 순으로 정렬한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 1000, type: 'expense', category: '나', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 1000, type: 'expense', category: '가', occurredAt: '2026-11-02' });
    const result = await repositories.categoryBreakdown('2026-11', 'expense');
    expect(result.map((r) => r.category)).toEqual(['가', '나']);
  });
});

describe('monthlyTotals', () => {
  it('최근 N개월의 수입·지출을 오래된 달부터 돌려주고 빈 달은 0으로 채운다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const add = (amount: number, type: 'income' | 'expense', occurredAt: string) =>
      repositories.addTransaction({ amount, type, category: '기타', occurredAt });
    await add(1000, 'expense', '2026-11-03');
    await add(2000, 'expense', '2026-11-20');
    await add(5000, 'income', '2026-11-01');
    await add(700, 'expense', '2026-09-15');
    await add(9999, 'expense', '2026-07-31');
    await add(9999, 'expense', '2026-12-01');

    expect(await repositories.monthlyTotals('2026-11', 3)).toEqual([
      { month: '2026-09', income: 0, expense: 700 },
      { month: '2026-10', income: 0, expense: 0 },
      { month: '2026-11', income: 5000, expense: 3000 },
    ]);
  });

  it('연도 경계를 넘는 구간도 계산한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 100, type: 'expense', category: '기타', occurredAt: '2025-12-31' });
    const result = await repositories.monthlyTotals('2026-02', 3);
    expect(result.map((r) => r.month)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(result[0].expense).toBe(100);
  });

  it('내역이 없으면 모두 0이다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const result = await repositories.monthlyTotals('2026-11');
    expect(result).toHaveLength(6);
    expect(result.every((r) => r.income === 0 && r.expense === 0)).toBe(true);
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

  it('isActive를 boolean으로 변환한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription({ name: 'A', amount: 1000, billingDay: 1 });
    const [item] = await repositories.listSubscriptions();
    expect(item.isActive).toBe(true);
  });
});

describe('구독 추가·수정·해지·삭제', () => {
  const valid = { name: '넷플릭스', amount: 17000, billingDay: 5 };

  it('추가하면 이름 공백을 제거하고 카테고리 기본값 구독을 적용한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription({ ...valid, name: '  넷플릭스  ', category: '  ' });
    const [item] = await repositories.listSubscriptions();
    expect(item).toMatchObject({ name: '넷플릭스', amount: 17000, billingDay: 5, category: '구독', isActive: true });
  });

  it.each([
    ['빈 이름', { ...valid, name: ' ' }],
    ['금액 0', { ...valid, amount: 0 }],
    ['소수 금액', { ...valid, amount: 10.5 }],
    ['결제일 0', { ...valid, billingDay: 0 }],
    ['결제일 32', { ...valid, billingDay: 32 }],
  ])('%s는 저장하지 않고 예외를 던진다', async (_name, input) => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await expect(repositories.addSubscription(input)).rejects.toThrow();
    expect(await repositories.listSubscriptions()).toHaveLength(0);
  });

  it('수정은 활성 상태를 유지하고, 없는 id는 false를 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription(valid);
    const [created] = await repositories.listSubscriptions();
    await repositories.setSubscriptionActive(created.id, false);

    expect(await repositories.updateSubscription(created.id, { ...valid, amount: 20000, billingDay: 10, category: '영상' })).toBe(true);
    const [updated] = await repositories.listSubscriptions();
    expect(updated).toMatchObject({ amount: 20000, billingDay: 10, category: '영상', isActive: false });
    expect(await repositories.updateSubscription(9999, valid)).toBe(false);
  });

  it('수정할 때 isActive를 주면 활성 상태도 함께 바뀐다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription(valid);
    const [created] = await repositories.listSubscriptions();

    await repositories.updateSubscription(created.id, { ...valid, amount: 18000, isActive: false });
    expect((await repositories.listSubscriptions())[0]).toMatchObject({ amount: 18000, isActive: false });
    expect((await repositories.monthlySummary('2099-12')).subscriptionExpense).toBe(0);

    await repositories.updateSubscription(created.id, { ...valid, amount: 18000, isActive: true });
    expect((await repositories.listSubscriptions())[0].isActive).toBe(true);
    expect((await repositories.monthlySummary('2099-12')).subscriptionExpense).toBe(18000);
  });

  it('잘못된 값으로 수정하면 예외를 던지고 기존 값을 유지한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription(valid);
    const [created] = await repositories.listSubscriptions();
    await expect(repositories.updateSubscription(created.id, { ...valid, amount: -1 })).rejects.toThrow();
    expect((await repositories.listSubscriptions())[0].amount).toBe(17000);
  });

  it('해지하면 월 구독 지출에서 빠지고 다시 활성화하면 돌아온다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription(valid);
    const [created] = await repositories.listSubscriptions();

    expect(await repositories.setSubscriptionActive(created.id, false)).toBe(true);
    expect((await repositories.listSubscriptions())[0].isActive).toBe(false);
    expect((await repositories.monthlySummary('2099-12')).subscriptionExpense).toBe(0);

    await repositories.setSubscriptionActive(created.id, true);
    expect((await repositories.monthlySummary('2099-12')).subscriptionExpense).toBe(17000);
    expect(await repositories.setSubscriptionActive(9999, false)).toBe(false);
  });

  it('삭제하면 목록에서 사라지고, 없는 id는 false를 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription(valid);
    const [created] = await repositories.listSubscriptions();
    expect(await repositories.deleteSubscription(created.id)).toBe(true);
    expect(await repositories.listSubscriptions()).toHaveLength(0);
    expect(await repositories.deleteSubscription(created.id)).toBe(false);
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

describe('지출 만족도', () => {
  it('저장하고 조회하며 입력하지 않으면 null이다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 20000, type: 'expense', category: '식비', occurredAt: '2026-11-01', satisfaction: 1 });
    await repositories.addTransaction({ amount: 3000, type: 'expense', category: '교통', occurredAt: '2026-11-02' });
    await repositories.addTransaction({ amount: 5000, type: 'expense', category: '카페·간식', occurredAt: '2026-11-03', satisfaction: null });

    const list = await repositories.listTransactions();

    expect(list.map((t) => [t.category, t.satisfaction])).toEqual([['카페·간식', null], ['교통', null], ['식비', 1]]);
  });

  it('수입에 만족도를 넣으면 거부한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    await expect(
      repositories.addTransaction({ amount: 1000, type: 'income', category: '급여', occurredAt: '2026-11-01', satisfaction: 2 }),
    ).rejects.toThrow('수입');
    expect(await repositories.listTransactions()).toHaveLength(0);
  });

  it('수정으로 만족도를 바꾸거나 비울 수 있다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const { lastInsertRowId } = await repositories.addTransaction({ amount: 20000, type: 'expense', category: '식비', occurredAt: '2026-11-01' });
    const edit = (satisfaction: 1 | 2 | 3 | null) =>
      repositories.updateTransaction(lastInsertRowId, { amount: 20000, type: 'expense', category: '식비', occurredAt: '2026-11-01', satisfaction });

    await edit(1);
    expect((await repositories.listTransactions())[0].satisfaction).toBe(1);
    await edit(3);
    expect((await repositories.listTransactions())[0].satisfaction).toBe(3);
    await edit(null);
    expect((await repositories.listTransactions())[0].satisfaction).toBeNull();
  });

  it('지출을 수입으로 바꿀 때 만족도가 남아 있으면 거부한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const { lastInsertRowId } = await repositories.addTransaction({ amount: 20000, type: 'expense', category: '식비', occurredAt: '2026-11-01', satisfaction: 1 });

    await expect(
      repositories.updateTransaction(lastInsertRowId, { amount: 20000, type: 'income', category: '급여', occurredAt: '2026-11-01', satisfaction: 1 }),
    ).rejects.toThrow('수입');
  });

  it('CSV 가져오기로 만족도가 함께 들어온다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    await repositories.importTransactions([
      { amount: 20000, type: 'expense', category: '식비', occurredAt: '2026-11-01', satisfaction: 1 },
      { amount: 3000, type: 'expense', category: '교통', occurredAt: '2026-11-02' },
    ]);

    const list = await repositories.listTransactions();
    expect(list.map((t) => t.satisfaction)).toEqual([null, 1]);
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
    const list = await repo.listTransactions({ categories: ['식비'] });
    expect(list.map((t) => t.amount)).toEqual([1000, 4000]);
  });

  it('카테고리를 여러 개 주면 그중 하나라도 일치하는 내역을 돌려준다', async () => {
    const repo = await seed();
    const list = await repo.listTransactions({ categories: ['식비', '교통'] });
    expect(list.map((t) => t.amount)).toEqual([2000, 1000, 4000]);
  });

  it('카테고리가 빈 배열이면 거르지 않는다', async () => {
    const repo = await seed();
    expect(await repo.listTransactions({ categories: [] })).toHaveLength(4);
  });

  it('월로 거른다', async () => {
    const repo = await seed();
    const list = await repo.listTransactions({ month: '2026-10' });
    expect(list.map((t) => t.occurredAt)).toEqual(['2026-10-30']);
  });

  it('필터를 조합하면 모두 만족하는 내역만 돌려준다', async () => {
    const repo = await seed();
    const list = await repo.listTransactions({ type: 'expense', categories: ['식비'], month: '2026-11' });
    expect(list.map((t) => t.amount)).toEqual([1000]);
  });

  it('일치하는 내역이 없으면 빈 배열', async () => {
    const repo = await seed();
    expect(await repo.listTransactions({ categories: ['없음'] })).toEqual([]);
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

describe('listTransactionCategories 유형 필터', () => {
  it('유형을 주면 그 유형의 내역에 쓰인 카테고리만 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 100, type: 'expense', category: '식비', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 100, type: 'income', category: '급여', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 100, type: 'expense', category: '기타', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 100, type: 'income', category: '기타', occurredAt: '2026-11-01' });

    expect(await repositories.listTransactionCategories('expense')).toEqual(['기타', '식비']);
    expect(await repositories.listTransactionCategories('income')).toEqual(['급여', '기타']);
    expect(await repositories.listTransactionCategories()).toEqual(['급여', '기타', '식비']);
  });
});

describe('listTransactionMonths', () => {
  it('내역이 있는 월을 중복 없이 최신순으로 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addTransaction({ amount: 100, type: 'expense', category: '식비', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 100, type: 'expense', category: '식비', occurredAt: '2026-11-20' });
    await repositories.addTransaction({ amount: 100, type: 'income', category: '급여', occurredAt: '2025-12-31' });
    await repositories.addTransaction({ amount: 100, type: 'expense', category: '교통', occurredAt: '2026-03-05' });

    expect(await repositories.listTransactionMonths()).toEqual(['2026-11', '2026-03', '2025-12']);
  });

  it('내역이 없으면 빈 배열이다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    expect(await repositories.listTransactionMonths()).toEqual([]);
  });
});

describe('monthlyExpenseDays', () => {
  it('해당 월 지출의 일별 합계와 건수를 일 오름차순으로 돌려주고 수입·다른 달은 제외한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const add = repositories.addTransaction;
    await add({ amount: 1000, type: 'expense', category: '식비', occurredAt: '2026-11-03' });
    await add({ amount: 2500, type: 'expense', category: '교통', occurredAt: '2026-11-03' });
    await add({ amount: 9000, type: 'expense', category: '쇼핑', occurredAt: '2026-11-15' });
    await add({ amount: 3000000, type: 'income', category: '급여', occurredAt: '2026-11-01' });
    await add({ amount: 777, type: 'expense', category: '식비', occurredAt: '2026-10-31' });

    expect(await repositories.monthlyExpenseDays('2026-11')).toEqual([
      { day: 3, total: 3500, count: 2 },
      { day: 15, total: 9000, count: 1 },
    ]);
  });

  it('지출이 없는 달은 빈 배열이다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    expect(await repositories.monthlyExpenseDays('2026-11')).toEqual([]);
  });

  it('고정지출은 포함하지 않는다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5 });

    expect(await repositories.monthlyExpenseDays('2099-12')).toEqual([]);
  });
});

describe('monthlySatisfactionRows', () => {
  const byKey = (rows: { satisfaction: number | null; category: string }[]) => (key: string) => rows.find((r) => `${r.satisfaction}|${r.category}` === key);

  it('해당 월 지출을 만족도·카테고리별로 합치고 평가하지 않은 지출은 null로 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const add = repositories.addTransaction;
    await add({ amount: 10000, type: 'expense', category: '식비', occurredAt: '2026-11-01', satisfaction: 1 });
    await add({ amount: 15000, type: 'expense', category: '식비', occurredAt: '2026-11-02', satisfaction: 1 });
    await add({ amount: 5000, type: 'expense', category: '식비', occurredAt: '2026-11-03' });
    await add({ amount: 60000, type: 'expense', category: '쇼핑', occurredAt: '2026-11-04', satisfaction: 3 });
    await add({ amount: 3000000, type: 'income', category: '급여', occurredAt: '2026-11-01' });
    await add({ amount: 777, type: 'expense', category: '식비', occurredAt: '2026-10-31', satisfaction: 2 });

    const rows = await repositories.monthlySatisfactionRows('2026-11');
    const find = byKey(rows);

    expect(rows).toHaveLength(3);
    expect(find('1|식비')).toMatchObject({ total: 25000, count: 2 });
    expect(find('null|식비')).toMatchObject({ total: 5000, count: 1 });
    expect(find('3|쇼핑')).toMatchObject({ total: 60000, count: 1 });
  });

  it('지출이 없는 달은 빈 배열이다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    expect(await repositories.monthlySatisfactionRows('2026-11')).toEqual([]);
  });
});

describe('월 예산', () => {
  it('설정 전에는 null이고, 저장하면 조회되며, 다시 저장하면 덮어쓴다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    expect(await repositories.getMonthlyBudget()).toBeNull();

    await repositories.setMonthlyBudget(500000);
    expect(await repositories.getMonthlyBudget()).toBe(500000);

    await repositories.setMonthlyBudget(700000);
    expect(await repositories.getMonthlyBudget()).toBe(700000);
  });

  it('양의 정수가 아니면 저장을 거부하고 기존 값을 유지한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.setMonthlyBudget(500000);

    await expect(repositories.setMonthlyBudget(0)).rejects.toThrow('예산');
    await expect(repositories.setMonthlyBudget(1000.5)).rejects.toThrow('예산');
    expect(await repositories.getMonthlyBudget()).toBe(500000);
  });
});

describe('돌아보기 조회·평가', () => {
  async function seed() {
    const { repositories } = await loadModulesWithFreshDatabase();
    const add = (amount: number, occurredAt: string, extra: { type?: 'income' | 'expense'; satisfaction?: 1 | 2 | 3 | 4 } = {}) =>
      repositories.addTransaction({ amount, type: extra.type ?? 'expense', category: extra.type === 'income' ? '급여' : '식비', occurredAt, satisfaction: extra.satisfaction });
    return { repositories, add };
  }

  it('평가하지 않은 지출만 최신순으로 돌려준다 (수입·평가한 지출·다른 달 제외)', async () => {
    const { repositories, add } = await seed();
    await add(1000, '2026-11-01');
    await add(2000, '2026-11-05');
    await add(3000, '2026-11-05'); // 같은 날이면 나중에 넣은 것이 먼저
    await add(4000, '2026-11-03', { satisfaction: 2 });
    await add(5000, '2026-11-04', { type: 'income' });
    await add(6000, '2026-10-31');

    const list = await repositories.listUnratedExpenses('2026-11');

    expect(list.map((t) => t.amount)).toEqual([3000, 2000, 1000]);
    expect(await repositories.countUnratedExpenses('2026-11')).toBe(3);
  });

  it('limit만큼만 조회하고 건수는 전체를 센다', async () => {
    const { repositories, add } = await seed();
    for (let day = 1; day <= 5; day++) await add(1000 * day, `2026-11-0${day}`);

    expect((await repositories.listUnratedExpenses('2026-11', 2)).map((t) => t.amount)).toEqual([5000, 4000]);
    expect(await repositories.countUnratedExpenses('2026-11')).toBe(5);
  });

  it('없으면 빈 목록과 0건이다', async () => {
    const { repositories } = await seed();

    expect(await repositories.listUnratedExpenses('2026-11')).toEqual([]);
    expect(await repositories.countUnratedExpenses('2026-11')).toBe(0);
  });

  it('지출의 만족도만 바꾸고 다른 값은 그대로 둔다', async () => {
    const { repositories, add } = await seed();
    await add(12000, '2026-11-02');
    const [before] = await repositories.listUnratedExpenses('2026-11');

    expect(await repositories.setTransactionSatisfaction(before.id, 4)).toBe(true);

    const [after] = await repositories.listTransactions();
    expect(after).toMatchObject({ id: before.id, amount: 12000, category: '식비', memo: null, occurredAt: '2026-11-02', satisfaction: 4 });
    expect(await repositories.countUnratedExpenses('2026-11')).toBe(0);
  });

  it('null을 주면 미평가로 되돌린다', async () => {
    const { repositories, add } = await seed();
    await add(12000, '2026-11-02', { satisfaction: 3 });
    const [row] = await repositories.listTransactions();

    expect(await repositories.setTransactionSatisfaction(row.id, null)).toBe(true);

    expect((await repositories.listTransactions())[0]).toMatchObject({ amount: 12000, satisfaction: null });
    expect(await repositories.countUnratedExpenses('2026-11')).toBe(1);
  });

  it('수입이거나 없는 id면 false이고, 1~4가 아닌 값은 거부한다', async () => {
    const { repositories, add } = await seed();
    await add(5000, '2026-11-04', { type: 'income' });
    await add(1000, '2026-11-01');
    const income = (await repositories.listTransactions({ type: 'income' }))[0];
    const [expense] = await repositories.listUnratedExpenses('2026-11');

    expect(await repositories.setTransactionSatisfaction(income.id, 1)).toBe(false);
    expect(await repositories.setTransactionSatisfaction(9999, 1)).toBe(false);
    await expect(repositories.setTransactionSatisfaction(expense.id, 5 as never)).rejects.toThrow('만족도');
    expect((await repositories.listTransactions({ type: 'income' }))[0].satisfaction).toBeNull();
  });
});

describe('listSubscriptionsForExport', () => {
  async function seed() {
    const loaded = await loadModulesWithFreshDatabase();
    const db = await loaded.database.getDatabase();
    const add = async (name: string, createdAt: string, isActive = true) => {
      await loaded.repositories.addSubscription({ name, amount: 10000, billingDay: 5 });
      await db.runAsync('UPDATE subscriptions SET created_at = ?, is_active = ? WHERE name = ?', `${createdAt} 12:00:00`, isActive ? 1 : 0, name);
    };
    await add('가', '2026-01-03');
    await add('나', '2026-11-20');
    await add('다', '2026-12-01');
    await add('해지', '2026-02-01', false);
    return loaded;
  }

  it('월을 주지 않으면 해지한 것까지 전부 등록일 순서로 돌려준다', async () => {
    const { repositories } = await seed();

    expect((await repositories.listSubscriptionsForExport()).map((s) => [s.name, s.isActive])).toEqual([
      ['가', true],
      ['해지', false],
      ['나', true],
      ['다', true],
    ]);
  });

  it('월을 주면 그 달 합계에 들어가는 항목만(사용 중, 등록 월 ≤ 그 달) 돌려준다', async () => {
    const { repositories } = await seed();

    expect((await repositories.listSubscriptionsForExport('2026-11')).map((s) => s.name)).toEqual(['가', '나']);
    expect((await repositories.listSubscriptionsForExport('2026-12')).map((s) => s.name)).toEqual(['가', '나', '다']);
    expect((await repositories.listSubscriptionsForExport('2025-12')).map((s) => s.name)).toEqual([]);
  });

  it('월별 목록은 리포트의 고정지출 합계와 같은 기준이다', async () => {
    const { repositories } = await seed();

    for (const month of ['2025-12', '2026-01', '2026-11', '2026-12']) {
      const listed = (await repositories.listSubscriptionsForExport(month)).reduce((n, s) => n + s.amount, 0);
      expect(listed).toBe((await repositories.monthlySummary(month)).subscriptionExpense);
    }
  });
});

describe('importBackup', () => {
  const tx = { amount: 5000, type: 'expense' as const, category: '식비', memo: '', occurredAt: '2026-11-01' };
  const subscription = (overrides: Partial<{ name: string; amount: number; billingDay: number; category: string; isActive: boolean; createdAt: string }> = {}) => ({
    name: '넷플릭스',
    amount: 17000,
    billingDay: 5,
    category: '구독',
    isActive: true,
    createdAt: '2026-03-12',
    ...overrides,
  });

  it('내역과 고정지출을 함께 추가하고 개수를 돌려준다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    const result = await repositories.importBackup([tx], [subscription(), subscription({ name: '월세', amount: 500000, billingDay: 1, category: '주거·공과금' })]);

    expect(result).toEqual({ imported: 1, skipped: 0, subscriptionsImported: 2, subscriptionsSkipped: 0 });
    expect(await repositories.listTransactionsForExport()).toHaveLength(1);
    expect(await repositories.listSubscriptions()).toHaveLength(2);
  });

  it('고정지출은 파일의 등록일과 상태로 복원하고 과거 월 합계가 그대로 유지된다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    await repositories.importBackup([], [subscription({ createdAt: '2026-01-03', amount: 500000 }), subscription({ name: '해지', createdAt: '2026-01-03', isActive: false })]);

    const list = await repositories.listSubscriptionsForExport();
    expect(list.map((s) => [s.name, s.isActive, s.createdAt.slice(0, 10)])).toEqual([
      ['넷플릭스', true, '2026-01-03'],
      ['해지', false, '2026-01-03'],
    ]);
    // 등록일이 오늘로 찍혔다면 1월~이번 달 전의 합계가 0이 된다
    expect((await repositories.monthlySummary('2026-01')).subscriptionExpense).toBe(500000);
    expect((await repositories.monthlySummary('2026-06')).subscriptionExpense).toBe(500000);
    expect((await repositories.monthlySummary('2025-12')).subscriptionExpense).toBe(0);
  });

  it('같은 파일을 다시 가져와도 고정지출이 중복되지 않는다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    const subs = [subscription(), subscription({ name: '월세', billingDay: 1 })];
    await repositories.importBackup([tx], subs);

    expect(await repositories.importBackup([tx], subs)).toEqual({ imported: 0, skipped: 1, subscriptionsImported: 0, subscriptionsSkipped: 2 });
    expect(await repositories.listSubscriptions()).toHaveLength(2);
  });

  it('이미 있는 고정지출의 상태는 덮어쓰지 않는다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5, category: '구독' });
    const [existing] = await repositories.listSubscriptions();
    await repositories.updateSubscription(existing.id, { name: '넷플릭스', amount: 17000, billingDay: 5, category: '구독', isActive: false });

    const result = await repositories.importBackup([], [subscription({ isActive: true })]);

    expect(result.subscriptionsSkipped).toBe(1);
    expect((await repositories.listSubscriptions())[0].isActive).toBe(false);
  });

  it('이름·금액·결제일·카테고리 중 하나라도 다르면 다른 고정지출로 본다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.importBackup([], [subscription()]);

    const result = await repositories.importBackup([], [subscription({ amount: 18000 }), subscription({ billingDay: 6 }), subscription({ category: '통신' }), subscription({ name: '왓챠' })]);

    expect(result.subscriptionsImported).toBe(4);
  });

  it('같은 고정지출이 여러 개면 기존 개수를 넘는 만큼만 추가한다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();
    await repositories.addSubscription({ name: '넷플릭스', amount: 17000, billingDay: 5, category: '구독' });

    const result = await repositories.importBackup([], [subscription(), subscription(), subscription()]);

    expect(result).toMatchObject({ subscriptionsImported: 2, subscriptionsSkipped: 1 });
  });

  it('고정지출 값이 유효하지 않으면 내역도 저장하지 않는다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    await expect(repositories.importBackup([tx], [subscription({ billingDay: 0 })])).rejects.toThrow('결제일');

    expect(await repositories.listTransactionsForExport()).toEqual([]);
    expect(await repositories.listSubscriptions()).toEqual([]);
  });

  it('고정지출을 저장하다 실패하면 이미 넣은 내역까지 롤백한다', async () => {
    const { database, repositories } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();
    await db.execAsync("CREATE TRIGGER fail_sub BEFORE INSERT ON subscriptions WHEN NEW.name = '실패' BEGIN SELECT RAISE(ABORT, '강제 실패'); END;");

    await expect(repositories.importBackup([tx], [subscription(), subscription({ name: '실패' })])).rejects.toThrow('강제 실패');

    expect(await repositories.listTransactionsForExport()).toEqual([]);
    expect(await repositories.listSubscriptions()).toEqual([]);
  });

  it('고정지출 없이 부르면 importTransactions와 같다', async () => {
    const { repositories } = await loadModulesWithFreshDatabase();

    expect(await repositories.importBackup([tx])).toEqual({ imported: 1, skipped: 0, subscriptionsImported: 0, subscriptionsSkipped: 0 });
    expect(await repositories.importTransactions([tx])).toEqual({ imported: 0, skipped: 1 });
  });
});
