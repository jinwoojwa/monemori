import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'monemori.db';
const LATEST_SCHEMA_VERSION = 4;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDatabase() {
  databasePromise ??= SQLite.openDatabaseAsync(DATABASE_NAME).catch((error: unknown) => {
    // 실패한 Promise를 캐시하면 재시도해도 계속 실패하므로 비운다.
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

export async function initializeDatabase() {
  const database = await getDatabase();
  await database.execAsync('PRAGMA journal_mode = WAL;');

  const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion < 1) {
    try {
      await database.execAsync(`
      BEGIN TRANSACTION;
      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        amount INTEGER NOT NULL CHECK(amount > 0),
        type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
        category TEXT NOT NULL,
        memo TEXT,
        occurred_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_transactions_occurred_at ON transactions(occurred_at);
      CREATE TABLE IF NOT EXISTS subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK(amount > 0),
        billing_day INTEGER NOT NULL CHECK(billing_day BETWEEN 1 AND 31),
        category TEXT NOT NULL DEFAULT '구독',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      PRAGMA user_version = 1;
      COMMIT;
    `);
    } catch (error) {
      // 중간에 실패하면 트랜잭션이 열린 채로 남아 재시도가 막히므로 되돌린다.
      await database.execAsync('ROLLBACK;').catch(() => undefined);
      throw error;
    }
  }

  if (currentVersion < 2) {
    try {
      await database.execAsync(`
      BEGIN TRANSACTION;
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      PRAGMA user_version = 2;
      COMMIT;
    `);
    } catch (error) {
      await database.execAsync('ROLLBACK;').catch(() => undefined);
      throw error;
    }
  }

  if (currentVersion < 3) {
    try {
      // 지출 만족도(1 아쉬워요, 2 보통이에요, 3 만족해요). 기존 내역과 수입은 NULL(미평가)이다.
      await database.execAsync(`
      BEGIN TRANSACTION;
      ALTER TABLE transactions ADD COLUMN satisfaction INTEGER
        CHECK (satisfaction IS NULL OR satisfaction IN (1, 2, 3));
      PRAGMA user_version = 3;
      COMMIT;
    `);
    } catch (error) {
      await database.execAsync('ROLLBACK;').catch(() => undefined);
      throw error;
    }
  }

  if (currentVersion < 4) {
    try {
      // 만족도에 4(어쩔 수 없어요)를 추가한다. SQLite는 CHECK 제약을 바꿀 수 없어 테이블을 새로 만들어 옮긴다.
      // 열 순서와 id는 그대로 유지한다.
      await database.execAsync(`
      BEGIN TRANSACTION;
      CREATE TABLE transactions_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        amount INTEGER NOT NULL CHECK(amount > 0),
        type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
        category TEXT NOT NULL,
        memo TEXT,
        occurred_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        satisfaction INTEGER CHECK (satisfaction IS NULL OR satisfaction IN (1, 2, 3, 4))
      );
      INSERT INTO transactions_new (id, amount, type, category, memo, occurred_at, created_at, satisfaction)
        SELECT id, amount, type, category, memo, occurred_at, created_at, satisfaction FROM transactions;
      DROP TABLE transactions;
      ALTER TABLE transactions_new RENAME TO transactions;
      CREATE INDEX IF NOT EXISTS idx_transactions_occurred_at ON transactions(occurred_at);
      PRAGMA user_version = 4;
      COMMIT;
    `);
    } catch (error) {
      await database.execAsync('ROLLBACK;').catch(() => undefined);
      throw error;
    }
  }

  if (LATEST_SCHEMA_VERSION !== 4) {
    throw new Error('새 마이그레이션을 추가해 주세요.');
  }
}
