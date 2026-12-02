# 列 API(読み取り・並び順の選択の更新)

ボードの列(「未着手」「進行中」「完了」など)の一覧を取得し(GET)、列ごとの並び順の選択(手動・優先度順・期限順。F-42)を更新する(PATCH)API です。一覧は、画面で、カードが 0 件の列も、表示するために使います([画面仕様](../requirements/screens.md) の状態表)。
列の追加・名前変更・削除(F-11〜F-13)は、まだありません。

| 項目 | 内容 |
|---|---|
| 版 | 0.3(下書き) |
| 更新日 | 2026-12-02 |
| 上位文書 | [機能要件](../requirements/functional.md)、[タスク API](tasks.md) |

## 1. 一覧 `GET /api/columns`

パラメータは、ありません。

**並び順**: 列の並び順(`position`)。同じときは、`id` の順。画面では、左から右に並べます。

**返す内容**: 列の配列(JSON)。

```json
[
  { "id": 1, "title": "未着手", "position": 0, "sortMode": "MANUAL" },
  { "id": 2, "title": "進行中", "position": 1, "sortMode": "MANUAL" },
  { "id": 3, "title": "完了", "position": 2, "sortMode": "MANUAL" }
]
```

| 項目 | 内容 |
|---|---|
| `id` | 列の ID。タスクの `columnId` と、同じ値 |
| `title` | 列の名前 |
| `position` | 列の並び順(左から右) |
| `sortMode` | 列ごとの並び順の選択(F-42)。`MANUAL`(手動。初期値)/ `PRIORITY`(優先度順)/ `DUE_DATE`(期限順) |

- カードの数や、カードの内容は、含みません。カードは、[タスク API](tasks.md) で取得し、`columnId` で、列に対応させます。

## 2. 並び順の選択の更新 `PATCH /api/columns/{id}`

列ごとの並び順の選択(`sortMode`)を変えます。**PATCH**は、「一部だけを変える」ためのメソッドです。今は、`sortMode` だけを変えられます(列名の変更(F-12)を作るときに、項目を足します)。

| 項目 | 必須 | 内容 |
|---|---|---|
| `sortMode` | はい | `MANUAL`(手動)/ `PRIORITY`(優先度順。高 → 中 → 低)/ `DUE_DATE`(期限順。近い順で、期限なしは最後) |

```json
{ "sortMode": "PRIORITY" }
```

- **成功**: `200 OK`。更新後の列(上の一覧の 1 件と同じ形)が返ります。
- **エラー**: 存在しない ID は `404`。`sortMode` がない、`null`、`MANUAL` などの 3 つ以外の値は `400`(形式は、[タスク API](tasks.md) と同じ)。
- **表示だけの選択です。カードの手動の並び順(`task.position`)は、変わりません。** 並び替えは、画面が、`sortMode` に従って、表示のときに行います。`GET /api/tasks` は、この選択を使いません(`sort` を指定しなければ、手動の順で返します)。
- **データベースでの守り**: `board_column.sort_mode` に、CHECK 制約(3 つ以外の値を、DB が拒否。マイグレーション V6)があります。

## 3. 動作の確認

### 3.1 準備
[タスク API](tasks.md) の 7.1 と同じです(データベースを起動し、バックエンドを起動する)。初期の列(3 列)は、通常の起動でも、入っています(テストデータは、不要)。

### 3.2 API を呼ぶ
```
curl http://localhost:8080/api/columns
```
`未着手` → `進行中` → `完了` の順に、3 件が返れば、成功です(`sortMode` は、`MANUAL`)。

並び順の選択を変えるときは、次のとおりです(列の ID は、一覧で確認します)。
```
curl -si http://localhost:8080/api/columns/1 -X PATCH -H "Content-Type: application/json" -d '{"sortMode":"PRIORITY"}'
```
データベースで、保存を確認するには、次を実行します(`psql` は、PostgreSQL に、SQL を送る道具です)。
```
docker exec taskmanagement-db psql -U postgres -d taskmanagement -c "SELECT id, title, sort_mode FROM board_column ORDER BY position;"
```

### 3.3 自動テスト
```
cd backend
./gradlew cleanTest test
```
`ColumnControllerTest`(3 件)と `ColumnUpdateControllerTest`(9 件)が、含まれます。
