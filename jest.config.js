module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/lib/testing/jestSetup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  // CI 러너(2코어)에서 병렬로 돌면 화면 테스트의 첫 테스트(모듈 로딩 + DB 초기화)가 5초 기본값을 넘는 일이 있어 넉넉히 둔다.
  testTimeout: 20000,
  testPathIgnorePatterns: ['/node_modules/', '/lib/testing/'],
};
