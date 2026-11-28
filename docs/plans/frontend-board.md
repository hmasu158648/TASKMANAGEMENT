# プラン: フロントエンド環境の作成と、検索結果のボード表示

| 項目 | 内容 |
|---|---|
| イシュー | PR 0: #14(PR #15)/ PR 1: #20(PR #21)/ PR 2: #22 |
| PR | #15、#21、#23(すべてマージ済み) |
| 状態 | 完了(2026-11-28。PR 0・PR 1・PR 2 すべてマージ済み) |

## 背景
バックエンドに、タスクの読み取り API(一覧・検索・詳細。[task-read-api.md](task-read-api.md))ができた。しかし、画面(React)は、まだない(`prototype/` に、HTML の試作があるだけ)。
React の環境を作り、**検索・絞り込みの結果が、ボード画面(列ごとにカードが並ぶ)として表示される**ところまで作る。

決定済みのこと([技術選定](../requirements/tech-stack.md)): React + TypeScript + Vite + Tailwind CSS、API 通信は `fetch`、状態管理は React 標準、テストは Vitest + React Testing Library、ESLint + Prettier。開発時は、Vite の中継(proxy)で、Spring Boot(8080)へつなぐ。

## 決定したこと
- **列は、「列の一覧 API」を先に追加して取得する。** タスクの API だけでは、カードが 0 件の列や、検索結果が 0 件の列を、表示できない([画面仕様](../requirements/screens.md) の状態表と合わない)ため。
- **範囲は、「ボード表示 + タイトル検索(F-40)+ 優先度の絞り込み(F-41)」まで。** 列ごとの並び替え(F-42)と、登録・更新・削除は、次の段階にする。
- **PR は 3 つに分け、順番に進める。** マージは、ユーザーの指示があったときだけ。1 つマージしてから、次に進む。

## 進め方(PR は 3 つ)
| 順番 | 内容 | ブランチ(例) |
|---|---|---|
| PR 0 | `docs/plans/` に、プランと索引を追加し、CLAUDE.md に運用ルールを追記する | `docs/#14-plans-index` |
| PR 1 | 列の一覧 API(`GET /api/columns`)を追加する | `feature/#20-column-list-api` |
| PR 2 | React の環境を作り、検索・優先度の絞り込みの結果を、ボードに表示する | `feature/#22-frontend-board` |

### PR 1: 列の一覧 API(バックエンド)
- `ColumnController`(`GET /api/columns`)。列の並び順(`position`)で返す。返す項目は、`id`、`title`、`position`(`sortMode` は、F-42 の段階で追加する)。
- 既存の `BoardColumnRepository` と、`TaskController` / `TaskService` / `TaskResponse`(record)の書き方に合わせる。
- テスト: `TaskControllerTest` と同じ方式(実際の PostgreSQL、`@Transactional`、`[test]` の印、`spring.flyway.ignore-migration-patterns=repeatable:missing`)。
- 文書: `docs/api/columns.md`(`docs/api/tasks.md` の形式)。

### PR 2: フロントエンド(React)
1. **環境の作成**: `frontend/` に、Vite の React + TypeScript のひな形。Tailwind CSS、ESLint、Prettier、Vitest + React Testing Library。`.gitignore`(`node_modules/`、`dist/` など。今は、`.gitignore` がない。`docs/plans/` は除外しない)。
2. **API の中継**: `vite.config.ts` で、`/api` を `http://localhost:8080` へ中継する(中継を使えば、CORS は不要)。加えて、備えとして、最小限の CORS をバックエンドに入れた([cors-config.md](cors-config.md)、イシュー #18)。
3. **型と通信**: `src/types.ts`(`Task`、`Column`、`Priority`)、`src/api.ts`(`fetchColumns()`、`fetchTasks({ q, priority })`)。
4. **画面**([画面仕様](../requirements/screens.md)の構成): `App.tsx`(状態を持つ)、`Header`(検索ボックス。入力が止まってから、約 300ms で API を呼ぶ。優先度の絞り込み)、`Board` / `Column` / `Card`(列名、カード数、タイトル・優先度・期限)。
   状態ごとの表示: 「カードがありません」、「該当するカードはありません」、期限切れの強調(F-05)、「サーバーに接続できません」。
5. **見た目**: `prototype/style.css` を参考に、Tailwind で作る。
6. **テスト**: `Card`(期限切れの強調)、`Board`(空の列・0 件の表示)、`App`(`fetch` をモックして、検索で API が呼ばれ、結果が出る)。
7. **文書**: `docs/requirements/tech-stack.md` の起動手順に、フロントエンドを追記する。「Vite の中継」(2.3 に「基本設計で確定する」とある)は、実装で確定した内容に更新する。

## 範囲外(次の段階)
- 列ごとの並び替えボタン(F-42。API の `sort` は全体用のため、列ごとの扱いの設計が必要)。
- カードの追加・編集・削除、ドラッグ&ドロップ、列の追加・変更・削除(登録・更新・削除の API が、まだない)。

## 確認方法(エンドツーエンド)
1. `docker compose up -d` → `backend/` で `./gradlew bootRun --args='--spring.profiles.active=dev'`。
2. PR 1: `curl http://localhost:8080/api/columns` で、3 列(未着手・進行中・完了)が、順番どおりに返る。`./gradlew cleanTest test` が成功する。
3. PR 2: `cd frontend && npm install && npm run dev` → `http://localhost:5173`。
   - 3 列に、12 件(未着手 5、進行中 4、完了 3)。
   - 検索「レポート」→ 1 件だけ。他の列は、列は残り、「該当するカードはありません」と出る。
   - 優先度「高」→ 5 件。検索との組み合わせも動く。
   - 期限切れ(2026-11-25 の「レポートを提出する」)が、赤で強調される。
   - バックエンドを止めると、「サーバーに接続できません」と出る。
4. `npm run test`、`npm run lint`、`npm run build` が成功する。

## 進捗
- PR 0: 完了(#14、PR #15)。あわせて、`.gitignore`(#16、PR #17)と、最小限の CORS([cors-config.md](cors-config.md)、#18、PR #19)も、完了。
- PR 1: 完了(#20、PR #21)。`GET /api/columns`(`ColumnController` / `ColumnService` / `ColumnResponse`)、`docs/api/columns.md`。実際のサーバーでの `curl` 確認も済み。
- PR 2: 完了(イシュー #22、PR #23)。
  - `frontend/`: Vite 8 + React 19 + TypeScript 7 + Tailwind CSS 4。`/api` は、Vite が 8080 へ中継する。
  - 画面: `Header`(検索・優先度)、`Board` / `Column` / `Card`、`App`(入力が止まって 300ms 後に API を呼ぶ。古い結果は捨てる)。
  - 確認: `npm run test`(16 件)、`npm run lint`、`npm run build` が成功。
  - 決定・わかったこと: ① 品質の道具は、ひな形の標準の **oxlint** を採用(当初案は ESLint)。② `.gitignore` は、ひな形の `frontend/.gitignore`(`node_modules`、`dist`)があるため、ルートへの追記は不要だった。③ **Windows では、`npm run test` を Git Bash ではなく PowerShell で実行する**(Git Bash だと、パスの表記の違いで、Vitest が動かない)。④ ひな形の `src/App.css` と `src/assets/` は、使わない(削除は、`rm` が禁止のため、ユーザーが行う)。
  - ブラウザでの表示は、ユーザーが確認済み(2026-11-28)。
  - 次の段階(未着手): カードの移動(ドラッグ&ドロップ。F-20、F-21)、カードの追加・編集・削除(F-01〜F-03)、列の操作(F-11〜F-13)、列ごとの並び替え(F-42)。バックエンドに、データを変更する API が、まだないため、先に API を作る。
