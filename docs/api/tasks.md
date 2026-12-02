# タスク API(読み取り・登録・更新・削除)

タスクの一覧・検索・詳細を取得し(GET)、新しいタスクを登録し(POST)、内容を更新し(PUT)、並べ替え(PATCH)、削除する(DELETE)API です。要件は、F-40(タイトル検索)、F-41(優先度の絞り込み)、F-42(並び替え)、F-01(タスク追加)、F-02(編集)、F-03(削除)、F-04(入力チェック)、F-20(列間の移動)、F-21(列内の並び替え)、F-30(自動保存)です。

| 項目 | 内容 |
|---|---|
| 版 | 0.5(下書き) |
| 更新日 | 2026-12-02 |
| 上位文書 | [機能要件](../requirements/functional.md) |

## 1. 一覧・検索 `GET /api/tasks`

条件は、すべて省略できます。複数指定すると、すべてを満たすタスクだけが返ります。

| パラメータ | 内容 | 例 |
|---|---|---|
| `q` | タイトルに含まれる文字(部分一致。大文字・小文字を区別しない)。空なら全件(F-40) | `?q=レポート` |
| `priority` | 優先度。`HIGH`(高)/ `MEDIUM`(中)/ `LOW`(低)(F-41) | `?priority=HIGH` |
| `columnId` | 列の ID | `?columnId=1` |
| `sort` | 並び順(F-42)。`MANUAL`(手動。既定)/ `PRIORITY`(優先度順)/ `DUE_DATE`(期限順) | `?sort=DUE_DATE` |

**並び順**
- `MANUAL`: 列の並び順 → 列の中の並び順(`position`)。
- `PRIORITY`: 高 → 中 → 低。同じ優先度の中は、期限が近い順(期限なしは、最後)。
- `DUE_DATE`: 期限が近い順(期限なしは、最後)。同じ期限の中は、優先度が高い順。
- `PRIORITY` と `DUE_DATE` で、それでも同順位のときは、`MANUAL` の並び順になります。

**返す内容**: タスクの配列(JSON)。

```json
[
  {
    "id": 168,
    "title": "要件定義書のレビュー",
    "description": "機能要件と未決事項を確認する",
    "priority": "HIGH",
    "columnId": 1,
    "columnTitle": "未着手",
    "position": 0,
    "dueDate": "2026-11-29",
    "createdAt": "2026-11-27T07:09:20.128Z",
    "updatedAt": "2026-11-27T07:09:20.128Z"
  }
]
```

- `description` と `dueDate` は、未設定のとき `null` です。
- 日時(`createdAt`、`updatedAt`)は UTC です。

**エラー**
- `400`: 値が不正(例: `priority=XXX`、`sort=XXX`、`columnId=abc`)。

- この `400` と、`404` の本文は、Spring Boot の標準の形で、登録の入力エラー(3 章の `errors` の形)とは異なります。

## 2. 詳細 `GET /api/tasks/{id}`

- 見つかれば、タスク 1 件(上と同じ項目)を返します。
- 見つからなければ、`404` です。

## 3. 登録 `POST /api/tasks`

新しいタスクを登録します。**POST**は、「新しくデータを作る」ための HTTP メソッドです(GET は「取ってくる」だけ)。データは、データベース(PostgreSQL)に保存されます。

**送る内容**(本文は JSON。`Content-Type: application/json`)

| 項目 | 必須 | 内容 |
|---|---|---|
| `title` | はい | タイトル。空・空白だけは不可。100 文字まで。前後の空白は、取り除いて保存する(F-04) |
| `columnId` | はい | 追加する列の ID(`GET /api/columns` で確認)。その列の**末尾**に追加される |
| `description` | いいえ | 説明。2000 文字まで |
| `priority` | いいえ | `HIGH` / `MEDIUM` / `LOW`。省略すると `MEDIUM`(中) |
| `dueDate` | いいえ | 期限日。`2030-01-31` の形式 |

```json
{ "title": "資料を作る", "columnId": 1, "description": "3 ページ", "priority": "HIGH", "dueDate": "2030-01-31" }
```

**成功**: `201 Created`。`Location` ヘッダーに、登録したタスクの URL(`/api/tasks/{id}`)が入り、本文には、登録したタスク(GET の一覧の 1 件と同じ形)が返ります。

**エラー**: `400 Bad Request`。本文は、次の形です。`errors` に、どの項目が、なぜ、正しくないかが入ります。
```json
{ "message": "入力内容に誤りがあります", "errors": [ { "field": "title", "message": "タイトルを入力してください" } ] }
```
400 になる例: タイトルが空・空白だけ・101 文字以上、説明が 2001 文字以上、`columnId` がない・存在しない列、`priority` が `XXX`、`dueDate` が日付の形式でない、本文が JSON でない(この場合の `errors` は空)。

**データベースの構造**: 優先度は、`priority` テーブル(`code`・`name`・`sort_order`。すべて UNIQUE)に分けてあり、`task.priority_id` から外部キーで参照します。存在しない優先度は、データベースが拒否します。API の値(`HIGH` など)は、`priority.code` です。

## 4. 内容の更新 `PUT /api/tasks/{id}`

タスクの内容を更新します。**PUT**は、「この内容で、丸ごと置き換える」ための HTTP メソッドです。変えない項目も、毎回、送ります(詳細ダイアログが、全項目を送る形に合います)。

**送る内容**(本文は JSON)

| 項目 | 必須 | 内容 |
|---|---|---|
| `title` | はい | タイトル。空・空白だけは不可。100 文字まで。前後の空白は、取り除く |
| `priority` | はい | `HIGH` / `MEDIUM` / `LOW` |
| `columnId` | はい | 所属する列(ステータス)。**変えると、移動先の列の末尾に入る**(元の列の位置は、詰まる)。変えないときは、今の列の ID を送る |
| `description` | いいえ | 説明(2000 文字まで)。省略・空だと、空になる |
| `dueDate` | いいえ | 期限日(`2030-01-31` の形式)。省略・`null` だと、期限なしになる |

```json
{ "title": "資料を作る(改)", "priority": "LOW", "columnId": 1, "description": "3 ページ", "dueDate": "2030-02-15" }
```

**成功**: `200 OK`。更新後のタスク(一覧の 1 件と同じ形)が返ります。
**エラー**: 存在しない ID は `404`。入力が正しくないとき(タイトルが空・長すぎる、優先度や列がない、存在しない列、不正な優先度や日付)は `400`(形式は、登録と同じ)。

## 5. 移動・並べ替え `PATCH /api/tasks/{id}/move`

タスクを、指定した列の、指定した位置に入れます。ドラッグ&ドロップでの、列間の移動(F-20)と、同じ列の中での並び替え(F-21)に使います。**PATCH**は、「一部だけを変える」ためのメソッドで、ここでは、置き場所(列と位置)だけを変えます。内容を直す PUT とは、別にしています。

| 項目 | 必須 | 内容 |
|---|---|---|
| `columnId` | はい | 移動先の列の ID(同じ列でもよい) |
| `position` | はい | 移動先の列の中で、入る位置(0 が先頭)。**動かすタスク自身を除いた並びの中での位置**。列のカード数以上なら、末尾に入る。負の数は `400` |

```json
{ "columnId": 2, "position": 0 }
```

- **成功**: `200 OK`。移動後のタスクが返ります(`columnId`、`columnTitle`、`position` が、新しい値)。
- **エラー**: 存在しない ID は `404`。存在しない列、位置が負の数・ない、は `400`。
- **並び順の保存**: 移動のたびに、影響する列(移動元と移動先)の `position` を、**0 から振り直します**(0, 1, 2…。欠番も重複もありません)。1 つのトランザクション(途中で失敗したら、全体を取り消す処理のまとまり)で行います。
- 振り直しで、位置が変わった、ほかのタスクも、更新日時(`updatedAt`)が、更新されます。

**データベースでの守り**: `task (column_id, position)` に、**UNIQUE 制約**(同じ列の中で、位置の重複を、禁止)があります(マイグレーション V5)。**遅延チェック**(`DEFERRABLE INITIALLY DEFERRED`)なので、並べ替えの途中で、一時的に重複しても、トランザクションの最後に、重複がなければ成功します。

## 6. 削除 `DELETE /api/tasks/{id}`

タスクを削除します(F-03)。**物理削除**です。データベースから、行そのものが消え、元に戻せません(「削除済み」の印だけを付けて残す「論理削除」は、していません)。削除の前の確認は、画面(確認ダイアログ)で行います。

- **成功**: `204 No Content`。本文は、ありません。
- **エラー**: 存在しない ID は `404`(同じ ID を 2 回削除すると、2 回目は `404`)。数字でない ID は `400`。
- **位置の詰め直し**: 消したあと、同じ列の残りのタスクの `position` を、**0 から振り直します**(0, 1, 2…。欠番も重複もありません)。1 つのトランザクションで行います。ほかの列には、影響しません。
- 確認: `curl -i -X DELETE "http://localhost:8080/api/tasks/<id>"`(204)。もう一度、同じ ID で呼ぶと、404 です。データベースから消えたことは、`docker exec taskmanagement-db psql -U postgres -d taskmanagement -c "SELECT count(*) FROM task WHERE id = <id>;"` で、確かめられます(0 になります)。

## 7. 動作の確認(テストデータを入れて、API を呼ぶ)

### 7.1 準備
1. リポジトリ直下で、データベースを起動します。
   ```
   docker compose up -d
   ```
2. `backend/` で、**`dev` プロファイル**で起動します(テストデータ 12 件が入ります)。
   ```
   cd backend
   ./gradlew bootRun --args='--spring.profiles.active=dev'
   ```
   - ログに `Migrating schema "public" with repeatable migration "test data"` と出れば、テストデータが入っています(すでにデータがあるときは、入りません)。
   - **通常の起動(`--args` なし)では、テストデータは入りません。**

### 7.2 API を呼ぶ(別のターミナルで)
ブラウザで URL を開いても、確認できます(GET のため)。

| 確認すること | コマンド |
|---|---|
| 全件(12 件) | `curl "http://localhost:8080/api/tasks"` |
| タイトル検索(F-40) | `curl "http://localhost:8080/api/tasks?q=%E3%83%AC%E3%83%9D%E3%83%BC%E3%83%88"`(「レポート」を URL の形式にしたもの) |
| 大文字・小文字を区別しない | `curl "http://localhost:8080/api/tasks?q=REVIEW"`(「Review the ER diagram」が返る) |
| 優先度の絞り込み(F-41) | `curl "http://localhost:8080/api/tasks?priority=HIGH"` |
| 列の絞り込み | `curl "http://localhost:8080/api/tasks?columnId=1"`(列の ID は、一覧の `columnId` で確認) |
| 優先度順(F-42) | `curl "http://localhost:8080/api/tasks?sort=PRIORITY"` |
| 期限順(F-42) | `curl "http://localhost:8080/api/tasks?sort=DUE_DATE"` |
| 組み合わせ | `curl "http://localhost:8080/api/tasks?priority=HIGH&columnId=1&sort=DUE_DATE"` |
| 詳細 | `curl "http://localhost:8080/api/tasks/<一覧で確認した id>"` |
| 見つからない(404) | `curl -i "http://localhost:8080/api/tasks/999999"` |
| 不正な値(400) | `curl -i "http://localhost:8080/api/tasks?priority=XXX"` |
| 登録(201) | `curl -si "http://localhost:8080/api/tasks" -X POST -H "Content-Type: application/json" -d '{"title":"curl check","columnId":1,"priority":"HIGH","dueDate":"2030-01-31"}'` |
| 登録の入力エラー(400) | `curl -si "http://localhost:8080/api/tasks" -X POST -H "Content-Type: application/json" -d '{"title":"   ","columnId":1}'` |

- 登録したデータは、データベースに入っています。直接確かめるには、`docker exec taskmanagement-db psql -U postgres -d taskmanagement -c "SELECT t.id, t.title, p.code, c.title FROM task t JOIN priority p ON p.id = t.priority_id JOIN board_column c ON c.id = t.column_id ORDER BY t.id DESC LIMIT 5;"` を実行します(`psql` は、PostgreSQL に、SQL を送る道具です)。
- 日本語を `q` に使うときは、URL の形式(パーセントエンコード)にします。`curl -G --data-urlencode "q=レポート" "http://localhost:8080/api/tasks"` でも、同じことができます。
- タスクの `id` は、データベースの連番のため、1 から始まるとは限りません。必ず、一覧で確認した `id` を使ってください。

### 7.3 自動テスト
データベースを起動した状態で、次を実行します。実際の PostgreSQL を使い、テストごとにデータを元に戻します(開発用のデータには、影響しません)。
```
cd backend
./gradlew test
```

### 7.4 テストデータを入れ直す
テストデータは、`task` テーブルが空のときだけ入ります。入れ直すときは、タスクを削除してから、`dev` プロファイルで起動し直してください。
```
docker compose exec db psql -U postgres -d taskmanagement -c "DELETE FROM task"
```
さらに、テストデータの内容(`R__test_data.sql`)を変更した場合は、Flyway が変更を検知して、再実行します。
