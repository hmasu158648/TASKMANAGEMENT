// toBeInTheDocument などの、画面用の確認(マッチャー)を使えるようにする。
// 各テストのあとの、画面の片付けは、vite.config.ts の test.globals: true により、自動で行われる。
import '@testing-library/jest-dom/vitest'
