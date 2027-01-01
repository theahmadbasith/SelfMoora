import { defineConfig } from 'vitest/config';

// Butuh emulator Firestore. Jalankan lewat `npm run test:server`.
export default defineConfig({
  test: {
    include: ['tests/server/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
