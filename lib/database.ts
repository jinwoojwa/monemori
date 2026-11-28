import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'monemori.db';
const LATEST_SCHEMA_VERSION = 2;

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

  if (LATEST_SCHEMA_VERSION !== 2) {
    throw new Error('새 마이그레이션을 추가해 주세요.');
  }
}
