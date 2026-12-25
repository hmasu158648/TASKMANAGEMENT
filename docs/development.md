# 開発の手引き

テストの実行、バックアップ、フォルダの構成をまとめた文書です。アプリの起動の手順は [README](../README.md#手元で動かす)、作業の進め方(イシュー・ブランチ・PR)は [開発ルール](development-workflow.md) にあります。

## テストと検査

| 対象 | 場所 | コマンド |
|---|---|---|
| API のテストと検査(まとめて) | `backend` | `./gradlew check` |
| API のテストだけ | `backend` | `./gradlew test` |
| 画面のテストと検査(まとめて) | `frontend` | `npm run check` |
| 画面のテストだけ | `frontend` | `npm run test` |
| 画面のコードの検査(oxlint) | `frontend` | `npm run lint` |
| 画面のコードの書式の確認(Prettier) | `frontend` | `npm run format:check` |
| 画面のビルド | `frontend` | `npm run build` |

**Windows では、画面のコマンドを、Git Bash ではなく PowerShell で実行してください。** Git Bash だと、パスの表記の違いで、テストが動かないことがあります。

## ポート

| 対象 | ポート |
|---|---|
| DB(PostgreSQL) | 5432 |
| API(Spring Boot) | 8080 |
| 画面(Vite) | 5173 |

ポートは**固定**です。別のポートでは起動しないでください。画面と API の通信が、この番号を前提にしているためです。

## データベースのバックアップ

PostgreSQL の標準の道具 `pg_dump` で、データをファイルに書き出せます。詳しくは、[非機能要件](requirements/non-functional.md)のリスク R-1 を参照してください。

## フォルダの構成

| フォルダ | 内容 |
|---|---|
| `backend/` | API(Java + Spring Boot) |
| `frontend/` | 画面(React + TypeScript) |
| `frontend/demo/` | README のデモ動画を録画するスクリプト |
| `infra/` | AWS の構成(Terraform。VPC、EC2、RDS、権限) |
| `deploy/` | AWS へのデプロイ用スクリプト(ビルド、EC2 の設定、入れ替え) |
| `docs/` | 要件定義、API、デプロイ、プラン、開発ルール |
| `prototype/` | 画面のイメージを確認した、最初のプロトタイプ(HTML / CSS / JavaScript。本番では使わない) |
| `docker-compose.yml` | PostgreSQL の起動設定(手元での開発専用) |
| `.claude/` | Claude Code の設定(ルール、フック、スキル) |
