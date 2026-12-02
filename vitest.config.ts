import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    include: [
      'shared/**/*.test.ts',
      'server/**/*.test.ts',
      'api/**/*.test.ts',
      'client/src/**/*.test.{ts,tsx}',
    ],
    environment: 'node',
    setupFiles: ['./client/src/test-setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['shared/**/*.ts', 'server/**/*.ts', 'client/src/**/*.{ts,tsx}'],
      exclude: [
        '**/*.test.*',
        '**/testFixtures.ts',
        'client/src/testUtils.ts',
        'client/src/main.tsx',
        'client/src/test-setup.ts',
        'client/src/vite-env.d.ts',
      ],
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 80 },
      reporter: ['text-summary', 'text'],
    },
  },
});
