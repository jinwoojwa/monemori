import { createFakeDatabase, loadModulesWithFreshDatabase } from '@/lib/testing/fakeSqlite';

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

describe('초기화 실패 복구', () => {
  function loadWith(open: () => Promise<ReturnType<typeof createFakeDatabase>>) {
    jest.resetModules();
    jest.doMock('expo-sqlite', () => ({ openDatabaseAsync: open }));
    return require('@/lib/database') as typeof import('@/lib/database');
  }

  it('DB 열기에 실패해도 다음 호출에서 다시 연다', async () => {
    let attempts = 0;
    const database = loadWith(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('열기 실패');
      return createFakeDatabase();
    });

    await expect(database.initializeDatabase()).rejects.toThrow('열기 실패');
    await expect(database.initializeDatabase()).resolves.toBeUndefined();
    expect(attempts).toBe(2);
  });

  it('마이그레이션이 중간에 실패하면 롤백해 재시도로 복구된다', async () => {
    const fake = createFakeDatabase();
    let failMigration = true;
    const flaky = {
      ...fake,
      execAsync: async (sql: string) => {
        if (failMigration && sql.includes('PRAGMA user_version = 1')) {
          // 트랜잭션을 연 채 실패하는 상황을 재현한다.
          await fake.execAsync('BEGIN TRANSACTION; CREATE TABLE transactions (id INTEGER);');
          throw new Error('마이그레이션 실패');
        }
        return fake.execAsync(sql);
      },
    };
    const database = loadWith(async () => flaky as ReturnType<typeof createFakeDatabase>);

    await expect(database.initializeDatabase()).rejects.toThrow('마이그레이션 실패');

    failMigration = false;
    await expect(database.initializeDatabase()).resolves.toBeUndefined();
    const db = await database.getDatabase();
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    expect(version?.user_version).toBe(1);
    expect(tables.map((t) => t.name)).toEqual(['subscriptions', 'transactions']);
  });
});
