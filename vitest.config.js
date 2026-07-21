import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/api/**/*.spec.js', 'tests/lifecycle/**/*.spec.js', 'tests/sftp/**/*.spec.js'],
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 120_000,
    hookTimeout: 120_000,
    setupFiles: ['tests/helpers/setup.js'],
  },
});
