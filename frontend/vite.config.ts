import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 開発のとき、/api への通信を、Spring Boot(8080)へ中継する。
    // ブラウザからは、同じ場所(5173)への通信に見えるので、CORS の問題が起きない。
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  test: {
    // true にすると、Testing Library が、各テストのあとに、画面を自動で片付ける
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
