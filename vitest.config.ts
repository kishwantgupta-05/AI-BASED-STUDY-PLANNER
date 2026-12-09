import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'frontend',
          environment: 'jsdom',
          setupFiles: ['./src/tests/setup.ts'],
          include: ['src/tests/**/*.test.tsx'],
        },
      },
      {
        test: {
          name: 'backend',
          environment: 'node',
          include: ['server/tests/**/*.test.ts'],
        },
      },
    ],
  },
});
