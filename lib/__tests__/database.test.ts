import { loadModulesWithFreshDatabase } from '@/lib/testing/fakeSqlite';

describe('initializeDatabase', () => {
  it('스키마 버전을 1로 올리고 테이블을 만든다', async () => {
    const { database } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();

    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );

    expect(version?.user_version).toBe(1);
    expect(tables.map((t) => t.name)).toEqual(['subscriptions', 'transactions']);
  });

  it('여러 번 호출해도 안전하다', async () => {
    const { database } = await loadModulesWithFreshDatabase();
    await expect(database.initializeDatabase()).resolves.toBeUndefined();
  });

  it('금액이 0 이하이면 DB CHECK 제약으로 거부한다', async () => {
    const { database } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();
    await expect(
      db.runAsync(
        "INSERT INTO transactions (amount, type, category, occurred_at) VALUES (0, 'expense', '식비', '2026-11-01')",
      ),
    ).rejects.toThrow();
  });
});
