import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    maxWorkers: 1,
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['src/pages/Loans/Loans.test.tsx'],
  },
})
