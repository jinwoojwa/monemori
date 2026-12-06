import { getDatabase } from '@/lib/database';

/** 화면 테스트용. 같은 파일 안의 테스트끼리 데이터가 섞이지 않도록 테이블을 비운다. */
export async function clearAllTables() {
  const db = await getDatabase();
  await db.execAsync('DELETE FROM transactions; DELETE FROM subscriptions; DELETE FROM settings;');
}

/**
 * 고정지출의 등록일(created_at)을 지정한 날짜로 바꾼다. created_at은 DB 시계(CURRENT_TIMESTAMP)를 쓰는데
 * 테스트는 Date만 가짜로 바꾸므로, 가짜 날짜보다 늦게 등록된 것으로 집계에서 빠지는 일을 막는다.
 */
export async function backdateSubscriptions(date = '2000-01-01') {
  const db = await getDatabase();
  await db.runAsync('UPDATE subscriptions SET created_at = ?', `${date} 00:00:00`);
}
