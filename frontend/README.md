# 画面(フロントエンド)

タスク管理アプリの画面です。React + TypeScript で作り、Vite で動かします。

起動の手順と、全体の説明は、[リポジトリ直下の README](../README.md) にあります。

## コマンド(Windows では PowerShell で実行)

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーを起動する(5173 番) |
| `npm run check` | 検査・書式の確認・ビルド・テストを、まとめて実行する |
| `npm run lint` | コードの検査(oxlint。設定は `.oxlintrc.json`) |
| `npm run format` | 書式を整える(Prettier) |

## フォルダの構成(src)

| 場所 | 内容 |
|---|---|
| `App.tsx` | 画面全体の状態と、API の呼び出し |
| `api.ts` | サーバーとの通信 |
| `components/` | 画面の部品 |
| `dnd.ts`、`sort.ts`、`date.ts` | 画面に依存しない計算 |
