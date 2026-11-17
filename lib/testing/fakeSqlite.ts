import { DatabaseSync } from 'node:sqlite';

type Param = string | number | null;

/** expo-sqlite의 SQLiteDatabase 중 앱이 쓰는 비동기 API만 node:sqlite로 흉내 낸 테스트용 어댑터. */
export function createFakeDatabase() {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => {
      db.exec(sql);
    },
    runAsync: async (sql: string, ...params: Param[]) => {
      const result = db.prepare(sql).run(...params);
      return {
        lastInsertRowId: Number(result.lastInsertRowid),
        changes: Number(result.changes),
      };
    },
    getFirstAsync: async <T>(sql: string, ...params: Param[]) =>
      (db.prepare(sql).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string, ...params: Param[]) =>
      db.prepare(sql).all(...params) as T[],
  };
}

/**
 * 모듈 상태(DB 싱글톤)를 초기화하고 expo-sqlite를 인메모리 DB로 대체한 뒤
 * 마이그레이션까지 마친 모듈을 돌려준다.
 */
export async function loadModulesWithFreshDatabase() {
  jest.resetModules();
  jest.doMock('expo-sqlite', () => ({
    openDatabaseAsync: async () => createFakeDatabase(),
  }));
  const database = require('@/lib/database') as typeof import('@/lib/database');
  const repositories = require('@/lib/repositories') as typeof import('@/lib/repositories');
  await database.initializeDatabase();
  return { database, repositories };
}
