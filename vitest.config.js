import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.js'], exclude: ['**/e2e.spec.js', 'node_modules/**'] } });
