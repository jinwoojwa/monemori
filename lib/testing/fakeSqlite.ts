import { DatabaseSync } from 'node:sqlite';

type Param = string | number | null;

// 만든 DB를 모아 두었다가 테스트 파일이 끝날 때 닫는다. 닫지 않으면 가비지 컬렉션이 나중에 핸들을 정리하면서
// 실험 기능인 node:sqlite가 jest 워커를 SIGSEGV로 죽이는 간헐 크래시가 날 수 있다.
// jest.resetModules()로 이 모듈이 여러 번 로드돼도 한곳에 모이도록 globalThis에 둔다.
const registry = globalThis as typeof globalThis & { __fakeDatabases?: DatabaseSync[] };

/** 지금까지 만든 가짜 DB를 모두 닫는다. 이미 닫혔으면 무시한다. */
export function closeAllFakeDatabases() {
  for (const db of registry.__fakeDatabases ?? []) {
    try {
      db.close();
    } catch {
      // 이미 닫힌 DB
    }
  }
  registry.__fakeDatabases = [];
}

/** expo-sqlite의 SQLiteDatabase 중 앱이 쓰는 비동기 API만 node:sqlite로 흉내 낸 테스트용 어댑터. */
export function createFakeDatabase() {
  const db = new DatabaseSync(':memory:');
  (registry.__fakeDatabases ??= []).push(db);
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
