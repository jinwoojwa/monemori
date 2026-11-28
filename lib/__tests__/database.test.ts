import { createFakeDatabase, loadModulesWithFreshDatabase } from '@/lib/testing/fakeSqlite';

describe('initializeDatabase', () => {
  it('스키마 버전을 3으로 올리고 테이블을 만든다', async () => {
    const { database } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();

    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );

    expect(version?.user_version).toBe(3);
    expect(tables.map((t) => t.name)).toEqual(['settings', 'subscriptions', 'transactions']);
  });

  // 이전 버전 스키마를 그대로 만든 뒤 앱의 마이그레이션이 최신으로 올리는지 확인한다.
  const V1_SCHEMA = `
    CREATE TABLE transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount INTEGER NOT NULL CHECK(amount > 0),
      type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
      category TEXT NOT NULL,
      memo TEXT,
      occurred_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK(amount > 0),
      billing_day INTEGER NOT NULL CHECK(billing_day BETWEEN 1 AND 31),
      category TEXT NOT NULL DEFAULT '구독',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO transactions (amount, type, category, occurred_at) VALUES (1000, 'expense', '식비', '2026-11-01');
  `;

  async function migrateFrom(version: 1 | 2) {
    const fake = createFakeDatabase();
    await fake.execAsync(V1_SCHEMA);
    if (version === 2) await fake.execAsync('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);');
    await fake.execAsync(`PRAGMA user_version = ${version};`);
    jest.resetModules();
    jest.doMock('expo-sqlite', () => ({ openDatabaseAsync: async () => fake }));
    const database = require('@/lib/database') as typeof import('@/lib/database');
    await database.initializeDatabase();
    return fake;
  }

  it('v1 DB를 최신(v3)으로 올리면 settings 테이블과 만족도 열이 생기고 기존 내역은 유지된다', async () => {
    const db = await migrateFrom(1);

    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    const row = await db.getFirstAsync<{ amount: number; satisfaction: number | null }>('SELECT amount, satisfaction FROM transactions');
    await db.runAsync("INSERT INTO settings (key, value) VALUES ('monthly_budget', '1')");
    expect(version?.user_version).toBe(3);
    expect(row).toEqual({ amount: 1000, satisfaction: null });
  });

  it('v2 DB를 v3으로 올리면 만족도 열이 NULL로 추가되고 기존 내역은 유지된다', async () => {
    const db = await migrateFrom(2);

    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    const rows = await db.getAllAsync<{ amount: number; satisfaction: number | null }>('SELECT amount, satisfaction FROM transactions');
    expect(version?.user_version).toBe(3);
    expect(rows).toEqual([{ amount: 1000, satisfaction: null }]);
  });

  it('만족도 열은 1~3 또는 NULL만 허용한다', async () => {
    const { database } = await loadModulesWithFreshDatabase();
    const db = await database.getDatabase();
    const insert = (value: number | null) =>
      db.runAsync(
        "INSERT INTO transactions (amount, type, category, occurred_at, satisfaction) VALUES (100, 'expense', '식비', '2026-11-01', ?)",
        value,
      );

    await expect(insert(1)).resolves.toBeDefined();
    await expect(insert(3)).resolves.toBeDefined();
    await expect(insert(null)).resolves.toBeDefined();
    await expect(insert(0)).rejects.toThrow();
    await expect(insert(4)).rejects.toThrow();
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
    expect(version?.user_version).toBe(3);
    expect(tables.map((t) => t.name)).toEqual(['settings', 'subscriptions', 'transactions']);
  });
});

describe('테스트용 가짜 DB 정리', () => {
  it('closeAllFakeDatabases는 만든 DB를 모두 닫고, 다시 불러도 안전하다', async () => {
    const { closeAllFakeDatabases } = require('@/lib/testing/fakeSqlite') as typeof import('@/lib/testing/fakeSqlite');
    const fake = createFakeDatabase();
    await fake.execAsync('CREATE TABLE t (id INTEGER)');

    closeAllFakeDatabases();

    await expect(fake.execAsync('SELECT 1')).rejects.toThrow();
    expect(() => closeAllFakeDatabases()).not.toThrow();
  });
});
