import { closeAllFakeDatabases } from '@/lib/testing/fakeSqlite';

// 각 테스트 파일이 끝나면 그 파일에서 연 가짜 DB를 모두 닫는다. (원인은 fakeSqlite.ts 참고)
afterAll(() => {
  closeAllFakeDatabases();
});
