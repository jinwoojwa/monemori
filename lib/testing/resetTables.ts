import { getDatabase } from '@/lib/database';

/** 화면 테스트용. 같은 파일 안의 테스트끼리 데이터가 섞이지 않도록 테이블을 비운다. */
export async function clearAllTables() {
  const db = await getDatabase();
  await db.execAsync('DELETE FROM transactions; DELETE FROM subscriptions; DELETE FROM settings;');
}
