# プラン: タスクの読み取り API(一覧・検索・詳細)とテストデータの投入

| 項目 | 内容 |
|---|---|
| イシュー | #10 |
| PR | #11(マージ済み) |
| 状態 | 完了(2026-11-27) |

## 背景
画面(React)を作る前に、タスクを取得する API が必要です。要件の F-40(タイトル検索)、F-41(優先度の絞り込み)、F-42(並び替え)を、サーバー側で実現します。
登録・更新・削除は、まだ作りません(読み取り専用)。

## 変更内容
1. **API**(`backend/src/main/java/com/example/taskmanagement/`)
   - `GET /api/tasks`: 一覧と検索。条件は `q`(タイトルの部分一致。大文字・小文字を区別しない)、`priority`(`HIGH` / `MEDIUM` / `LOW`)、`columnId`、`sort`(`MANUAL`(既定)/ `PRIORITY` / `DUE_DATE`)。すべて省略できる。
   - `GET /api/tasks/{id}`: 詳細。見つからなければ 404。
   - 不正な値(例: `priority=XXX`)は 400。
   - 構成: `TaskController` → `TaskService` → `TaskRepository`。返す形は、`TaskResponse`(record)。列の名前(`columnTitle`)も、一緒に返す。
2. **テストデータ**: `dev` プロファイルで起動したときだけ、12 件が入る(`db/testdata/R__test_data.sql`、`application-dev.yml`)。`task` テーブルが空のときだけ入る。通常の起動では、入らない。
3. **自動テスト**: `TaskControllerTest`(13 件)。実際の PostgreSQL を使い、テストごとに取り消す。
4. **文書**: `docs/api/tasks.md`(仕様と動作確認の手順)、`docs/requirements/tech-stack.md`(起動手順)。

## 実際にやったこと・わかったこと
- **動作確認(curl)**: 全件、検索、大文字・小文字の区別なし、優先度、列、優先度順、期限順、詳細、404、400(3 種類)、組み合わせを確認し、すべて仕様どおり。
- **自動テストの失敗と修正**: `dev` プロファイルで起動した DB には、テストデータ(`R__test_data.sql`)が「適用済み」と記録される。テストは `dev` なしで動くため、Flyway の検証が「適用済みなのにファイルがない」で失敗した(13 件すべて)。
  `TaskControllerTest` の `@SpringBootTest` に `properties = "spring.flyway.ignore-migration-patterns=repeatable:missing"` を付けて解決した(`R__` の「見つからない」だけを無視する。`V` の検証は、そのまま行う)。
- **`id` が 164 から始まる理由**: 自動採番は、データを削除しても、取り消された登録でも進む。テストと入れ直しの繰り返しで、進んだ。`id` は、連続していなくてよい。
- **列の一覧を返す API は、まだない**。画面で、カードが 0 件の列を出すために、次に作る([frontend-board.md](frontend-board.md) の PR 1)。

## 確認方法
- `docker compose up -d` → `cd backend && ./gradlew bootRun --args='--spring.profiles.active=dev'`
- 手順は、[タスク API](../api/tasks.md) の 3 章。自動テストは、`cd backend && ./gradlew cleanTest test`(`cleanTest` を付けないと、前回の結果を再利用して、実行されないことがある)。

## 対象外
タスクの登録・更新・削除、列の API、ドラッグ&ドロップ。
