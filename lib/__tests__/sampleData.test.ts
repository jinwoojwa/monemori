import { loadModulesWithFreshDatabase } from '@/lib/testing/fakeSqlite';

const NOW = new Date(2026, 10, 25); // 2026-11-25 (로컬)

async function load() {
  const modules = await loadModulesWithFreshDatabase();
  // resetModules 이후이므로 repositories와 같은 DB 인스턴스를 쓰도록 여기서 require한다.
  const sampleData = require('@/lib/sampleData') as typeof import('@/lib/sampleData');
  return { ...modules, sampleData };
}

describe('seedSampleData', () => {
  it('이번 달 내역·이전 달 내역·고정지출을 넣고 예산이 없으면 100만 원으로 설정한다', async () => {
    const { repositories, database, sampleData } = await load();

    const result = await sampleData.seedSampleData(NOW);

    expect(result.subscriptions).toBe(4);
    expect((await repositories.listTransactions({ limit: 1000 })).length).toBe(result.transactions);
    expect(await repositories.getMonthlyBudget()).toBe(1_000_000);
    // 등록일은 DB 시계(실제 오늘)라 가짜 날짜(11월)보다 늦으면 집계에서 빠진다. 같은 DB 인스턴스를 쓰도록 여기서 바꾼다.
    await (await database.getDatabase()).runAsync("UPDATE subscriptions SET created_at = '2000-01-01 00:00:00'");
    const summary = await repositories.monthlySummary('2026-11');
    expect(summary.expense).toBe(695_150);
    expect(summary.subscriptionExpense).toBe(91_900);
    // 이전 두 달도 있어 추이 차트가 채워진다.
    expect((await repositories.monthlySummary('2026-10')).income).toBe(3_000_000);
    expect((await repositories.monthlySummary('2026-09')).income).toBe(3_000_000);
  });

  it('이번 달과 이전 달 지출 모두에 세 가지 만족도가 고르게 들어가 분석을 확인할 수 있다', async () => {
    const { repositories, sampleData } = await load();

    await sampleData.seedSampleData(NOW);

    for (const month of ['2026-11', '2026-10', '2026-09']) {
      const expenses = (await repositories.listTransactions({ month, type: 'expense', limit: 1000 }));
      const counts = [1, 2, 3].map((v) => expenses.filter((t) => t.satisfaction === v).length);
      expect(counts.every((n) => n > 0)).toBe(true);
      // 평가하지 않은 지출도 섞여 있다.
      expect(expenses.some((t) => t.satisfaction === null)).toBe(true);
    }
  });

  it('일부 지출에는 만족도가 들어가 있고 수입에는 없다', async () => {
    const { repositories, sampleData } = await load();

    await sampleData.seedSampleData(NOW);

    const list = await repositories.listTransactions({ limit: 1000 });
    expect(list.some((t) => t.satisfaction === 1)).toBe(true);
    expect(list.some((t) => t.satisfaction === 2)).toBe(true);
    expect(list.some((t) => t.satisfaction === 3)).toBe(true);
    expect(list.filter((t) => t.type === 'income').every((t) => t.satisfaction === null)).toBe(true);
  });

  it('여러 번 넣어도 중복되지 않는다', async () => {
    const { repositories, sampleData } = await load();

    await sampleData.seedSampleData(NOW);
    const first = (await repositories.listTransactions({ limit: 1000 })).length;
    await sampleData.seedSampleData(NOW);

    expect((await repositories.listTransactions({ limit: 1000 })).length).toBe(first);
    expect((await repositories.listSubscriptions()).length).toBe(4);
  });

  it('이미 설정한 예산은 덮어쓰지 않는다', async () => {
    const { repositories, sampleData } = await load();
    await repositories.setMonthlyBudget(300_000);

    await sampleData.seedSampleData(NOW);

    expect(await repositories.getMonthlyBudget()).toBe(300_000);
  });

  it('오늘이 월초여도 내역 날짜가 미래로 넘어가지 않는다', async () => {
    const { repositories, sampleData } = await load();

    await sampleData.seedSampleData(new Date(2026, 10, 2));

    const thisMonth = await repositories.listTransactions({ month: '2026-11', limit: 1000 });
    expect(thisMonth.every((t) => t.occurredAt <= '2026-11-02')).toBe(true);
  });
});

describe('clearSampleData', () => {
  it('샘플만 지우고 실제 내역·고정지출·예산은 유지한다', async () => {
    const { repositories, sampleData } = await load();
    await repositories.addTransaction({ amount: 5000, type: 'expense', category: '식비', memo: '진짜 점심', occurredAt: '2026-11-01' });
    await repositories.addTransaction({ amount: 7000, type: 'expense', category: '식비', occurredAt: '2026-11-02' });
    await repositories.addSubscription({ name: '진짜 구독', amount: 9000, billingDay: 1 });
    await sampleData.seedSampleData(NOW);

    const result = await sampleData.clearSampleData();

    expect(result.subscriptions).toBe(4);
    const remaining = await repositories.listTransactions({ limit: 1000 });
    expect(remaining.map((t) => t.amount).sort()).toEqual([5000, 7000]);
    expect((await repositories.listSubscriptions()).map((s) => s.name)).toEqual(['진짜 구독']);
    expect(await repositories.getMonthlyBudget()).toBe(1_000_000);
  });
});

describe('샘플 고정지출', () => {
  it('구독·통신·보험 카테고리에 걸쳐 들어간다', async () => {
    const { repositories, sampleData } = await load();

    await sampleData.seedSampleData(NOW);

    const categories = (await repositories.listSubscriptions()).map((s) => s.category).sort();
    expect(categories).toEqual(['구독', '구독', '보험·금융', '통신']);
  });
});
