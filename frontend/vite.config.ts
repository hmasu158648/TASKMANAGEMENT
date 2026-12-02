import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // ポートは 5173 に固定する。使用中のとき、Vite は、通常、黙って別のポート(5174 など)に移るが、
    // それだと、バックエンドの CORS の許可(localhost:5173)などと合わなくなる。strictPort: true で、
    // 使用中なら、移らずに、エラーで止まる。そのときは、使用中のプロセスを止めてから、起動し直す。
    port: 5173,
    strictPort: true,
    // 開発のとき、/api への通信を、Spring Boot(8080)へ中継する。
    // ブラウザからは、同じ場所(5173)への通信に見えるので、CORS の問題が起きない。
    proxy: {
      // バックエンドは 127.0.0.1 だけで待ち受けるので、中継先も、番号で指定する(localhost は ::1 になることがある)
      '/api': 'http://127.0.0.1:8080',
    },
  },
  test: {
    // true にすると、Testing Library が、各テストのあとに、画面を自動で片付ける
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
