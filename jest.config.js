// jest-expo preset. Intentionally NO `roots` or `testMatch` keys: leaving them at
// the jest-expo defaults means ALL **/*.test.ts(x) under the repo are collected
// by the default glob, so later plans' tests (01-05 golden + integration) are
// covered by Plan 02's `npm test` step with no per-plan CI edits.
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|lucide-react-native))',
  ],
};
