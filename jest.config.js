module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/lib/testing/jestSetup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/lib/testing/'],
};
