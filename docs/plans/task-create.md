# プラン: タスクの新規登録(POST API と登録画面)

| 項目 | 内容 |
|---|---|
| イシュー | バックエンド: #45 / 画面: #46 |
| PR | バックエンド: #47 / 画面: #48(どちらもマージ済み) |
| 状態 | 完了(2026-12-01。バックエンド・画面とも、マージ済み) |

## 背景
今のアプリは、タスクを見るだけです(GET の一覧・検索・詳細と、ボードの表示)。要件 F-01(カード追加)、F-04(入力チェック)、F-30(自動保存)を満たす、最初の「書き込み」を作ります。
**GET は「取ってくる」、POST は「新しく作る」ための HTTP メソッド**です。登録したデータは、PostgreSQL に保存します(ブラウザの localStorage は使いません)。
対象外: 更新・削除・列間の並べ替え・列の追加。

## 決定したこと
1. **優先度は、別テーブル `priority` にする。** 「高・中・低」は、決まった少数の値なので、1 か所で管理すると、表記ゆれを防げ、外部キーで、存在しない値を DB が拒否できる。API の値(`HIGH` など)は、変えない。
2. **列名(`board_column.title`)に、UNIQUE は付けない。** 要件に、重複禁止の指定がなく、今回は列を作らない。列の追加を作るときに、あらためて決める。
3. **`task (column_id, position)` にも、UNIQUE は付けない。** ドラッグでの入れ替え(F-21)のとき、一時的に重複するため。
4. 登録は、`POST /api/tasks`(列の ID は、本文の `columnId`)。成功は 201 と、登録した内容。入力エラーは 400(どの項目が、なぜ、を返す)。並び順は、その列の末尾。優先度を省略したら、MEDIUM。
5. 画面は、[画面仕様](../requirements/screens.md)どおり、列の「＋カードを追加」から、**入力ダイアログ**を開く。

## 変更内容
### 1. バックエンド(PR 1: イシュー #45)
- `V4__create_priority.sql`: `priority` テーブル(`code`・`name`・`sort_order` に UNIQUE)を作り、`task.priority`(文字)を、`task.priority_id`(外部キー)に置き換える。既存のタスクは、移す。
- `PriorityLevel`(エンティティ)、`PriorityLevelRepository`、`Task` の優先度を、参照に変更。
- `CreateTaskRequest`(入力チェック付き)、`TaskController.create`、`TaskService.create`、`TaskRepository.findMaxPosition`。
- `GlobalExceptionHandler`、`InvalidInputException`(400 の返し方)。
- `CorsConfig` に POST を追加。`R__test_data.sql` を、新しい構造に合わせて修正。
- テスト: `TaskCreateControllerTest`(13 件)、`CorsConfigTest` に POST を追加。
- 文書: [タスク API](../api/tasks.md)、[データの整理](../requirements/data-concept.md)。

### 2. 画面(PR 2: イシュー #46)
- 列の「＋カードを追加」、入力ダイアログ(タイトル・説明・優先度・期限)、タイトルが空のときの入力チェック、失敗時に入力を残す、登録後の一覧の取得し直し。テスト。

## 確認方法
- 自動テスト: `cd backend` → `./gradlew test`(全 34 件)。画面は、PowerShell で `npm test`、`npm run lint`、`npm run build`。
- 動作確認: 登録する → **`psql` で、DB を直接検索して、保存を確認する** → ブラウザを再読み込みしても残る。
  `docker exec taskmanagement-db psql -U postgres -d taskmanagement -c "SELECT t.id, t.title, p.code, c.title FROM task t JOIN priority p ON p.id = t.priority_id JOIN board_column c ON c.id = t.column_id ORDER BY t.id DESC LIMIT 5;"`

## 進捗
- [x] 計画の承認(2026-12-01)
- [x] バックエンド: V4、API、テスト 34 件(すべて成功)、`curl` と `psql` での確認(登録 → DB に保存。外部キー・UNIQUE が、不正な値を拒否することも確認)
- [x] バックエンドの PR・マージ(#47)
- [x] 画面: ダイアログ、登録後の再取得、テスト(全 26 件が成功。lint・書式・ビルドも成功)
- [x] 画面の PR・マージ(#48)
- [x] 画面からの登録 → DB 確認 → 再読み込みの確認: 画面から 3 件を登録し、`psql` で、`task`・`priority`・`board_column` を結んだ検索で、3 件が保存されていること(列の末尾の位置、優先度の初期値 MEDIUM、期限なしも含む)を確認。再読み込みしても、カードが残ることを確認(2026-12-01)
- [x] 確認用に登録した 4 件(curl の 1 件と、画面の 3 件)は、確認後に、DB から削除した(残りは、テストデータの 12 件)
