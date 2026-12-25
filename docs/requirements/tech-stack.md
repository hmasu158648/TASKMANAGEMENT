# 技術選定

| 項目 | 内容 |
|---|---|
| 版 | 0.12(下書き) |
| 更新日 | 2026-12-09 |
| 状態 | レビュー待ち |
| 変更点(v0.11 → v0.12) | AWS へのデプロイに使う技術(EC2・RDS・nginx、Terraform、デプロイ用スクリプト)を、「開発・運用の環境」に追加 |
| 上位文書 | [要件定義書](requirements.md) |

> **技術選定**とは、「どの技術で作るか」を、理由とともに決めることです。今回は、**スクールの講師から、次の技術を指定されました。**
> - サーバー:**Java + Spring Boot**
> - 画面:**React**(Next.js は、今回は対象外)
> - データベース:**PostgreSQL**
>
> これを前提に、それ以外のツールを、Java・Spring Boot・React に合わせて選びました。サーバー側のバージョン(Java 25、Spring Boot 4.0、Gradle 9.9.1)は、バックエンドの環境構築で確定しました。残りのバージョンと、ライブラリの最終決定は、基本設計(`docs/design/`)で行います。

## 1. 指定された技術(変更しない)

| 区分 | 技術 | 補足 |
|---|---|---|
| サーバー | Java + Spring Boot | API(画面からの要求を受けて、データベースを操作する部分)を作る |
| 画面 | React | Next.js は使わない(対象外)。React だけで、1画面のアプリを作る |
| データベース | PostgreSQL(**17 を仮採用**。バージョンは [Q5](requirements.md) で講師に確認中) | Docker Compose で PostgreSQL を起動し、localhost で運用する |

## 2. 合わせて選んだツール

### 2.1 画面(React 側)
| 区分 | 採用 | 選んだ理由 |
|---|---|---|
| 言語 | TypeScript | 型でミスを早く見つけられる。React の標準的な組み合わせ |
| 作成環境・ビルド | Vite(React + TypeScript のひな形) | 軽く、速い。Next.js を使わない React の、現在の標準的な作り方 |
| パッケージ管理 | npm(Node.js の LTS 版) | Node.js に標準で付属する。追加の導入が不要 |
| スタイル(CSS) | Tailwind CSS | 講師の指定。クラス名で見た目を指定でき、Vite と組み合わせやすい |
| ドラッグ&ドロップ | **dnd-kit**(採用。`@dnd-kit/core`、`@dnd-kit/sortable`、`@dnd-kit/utilities`) | React 用で、列間の移動と並び替えを、少ない手間で実現できる。キーボード操作にも、対応している |
| 状態管理 | React 標準(useState / useReducer) | 1画面のアプリなので、追加のライブラリは不要 |
| API 通信 | ブラウザ標準の `fetch` | 追加のライブラリが不要 |
| テスト | Vitest + React Testing Library | Vite と相性がよく、設定が少ない |
| コードの品質 | **oxlint** + Prettier(当初案は ESLint + Prettier) | 書き方の誤りと、体裁のばらつきを、自動で検出・整える。oxlint は ESLint と同じ役割の、高速な道具で、現在の Vite のひな形(React + TypeScript)が標準で採用しているため、そのまま使う |

### 2.2 サーバー(Java・Spring Boot 側)
| 区分 | 採用 | 選んだ理由 |
|---|---|---|
| Java のバージョン | **Java 25**(最新の LTS 版) | 長期サポートがある最新の版。Spring Boot 4.0 が対応している。検討した版:25 / 21 / 17(17 は Spring Boot 4.x の最低条件) |
| Spring Boot のバージョン | **4.0 系(4.0.7)** | Spring Boot に正式な LTS はなく、無料サポートは約13か月。3.5 系は無料サポートが終了済みのため、4.x を採用。検討した版:4.1(最新)/ 4.0 / 3.5 |
| ビルド・依存管理 | Gradle(9.9.1、ラッパー `gradlew` を同梱) | 講師の指定。ひな形は `backend/` に作成済み(Spring Initializr は使わず、手書きで作成) |
| Web API | Spring Web(REST、JSON 形式) | Spring Boot の標準 |
| DB アクセス | Spring Data JPA(Hibernate) | Spring Boot の標準的な方法。SQL を直接書く量を減らせる |
| DB の接続 | PostgreSQL JDBC ドライバー。接続先は `application.yml` に設定済み(`localhost:5432`、DB 名 `taskmanagement`) | PostgreSQL に接続するための部品。接続先とパスワードは、環境変数(`DB_URL`、`DB_USER`、`DB_PASSWORD`)で上書きできる。既定のパスワードは、ローカル開発専用 |
| 入力チェック | Bean Validation(Spring Boot Starter Validation) | タイトル必須などのチェック(F-04)を、サーバー側でも行う |
| テーブルの作成・変更 | Flyway(定義は `backend/src/main/resources/db/migration/` に `V1__init.sql`、`V2__create_task.sql` の形式で置く) | テーブルの定義を、ファイルで管理できる。起動時に、未適用のものだけが自動で適用される。適用済みのファイルは書き換えず、変更は新しい番号のファイルで追加する。Hibernate は `ddl-auto: validate` とし、テーブルは作らず、エンティティとの一致を確認するだけにしている |
| テスト | JUnit 5 + Spring Boot Test | Spring Boot に標準で含まれる |
| コードの品質 | コンパイラの警告(`-Xlint`、警告は失敗)、**SpotBugs**、**Spotless** | `./gradlew check` で、テストと一緒に実行する。SpotBugs は不具合になりやすい書き方を探し、Spotless は未使用の import や行末の空白を確認する |
| 設定の管理 | `application.yml` | 接続先などを、プログラムと分けて管理する |

### 2.3 開発・運用の環境
| 区分 | 採用 | 選んだ理由 |
|---|---|---|
| PostgreSQL の起動 | Docker Compose(リポジトリ直下の `docker-compose.yml`、イメージ `postgres:17`、データは名前付きボリューム `pgdata` に保存) | `docker compose up -d` で起動できる。PC に直接インストールする方法でも可(接続先は同じ localhost:5432) |
| バックアップ | `pg_dump`(PostgreSQL の標準ツール) | データベースを、ファイルに書き出せる |
| AWS 上の実行環境 | **EC2**(Amazon Linux 2023、小型 1 台)に、**nginx**(画面の配信と `/api` の中継)と Spring Boot(systemd で起動)を載せる。データベースは **RDS(PostgreSQL 17)** | 1 台構成で、部品が少なく、全体を理解しやすい。画面と API を同じ場所(80 番)に見せるので、CORS が不要。構成の詳細は、[インフラ構成](../deploy/infrastructure.md) |
| インフラのコード化 | **Terraform**(`infra/`。AWS プロバイダー 6 系) | AWS の構成を、コードで管理し、同じ環境を何度でも作れる・まとめて消せる(消し忘れの課金を防ぐ) |
| デプロイ | PC でビルドして、`scp` で EC2 に送る(`deploy/` のスクリプト) | EC2 は、メモリが小さく、ビルドに向かないため。パスワードは、Secrets Manager から EC2 の中で取り出す。手順は、[デプロイ手順](../deploy/aws-deploy-steps.md) |
| バージョン管理 | Git + GitHub | すでに使っている |
| 開発のときの通信 | Vite の開発サーバーから、Spring Boot の API へ中継する。**加えて、バックエンドに最小限の CORS 設定を入れている**(`backend/.../config/CorsConfig.java`) | 画面(例:5173 番)とサーバー(例:8080 番)を、別々に動かしながら開発できる。中継を使えば、CORS は不要だが、中継を使わず直接呼ぶ場合や、将来の公開に備えて、入れておく。許可するオリジンは、`app.cors.allowed-origins`(環境変数 `CORS_ALLOWED_ORIGINS`)で変えられ、既定は `http://localhost:5173`。許可するメソッドは、`GET`、`POST`、`PUT`、`PATCH`、`DELETE`(と事前確認の `OPTIONS`) |

### 2.4 使用しているバージョン一覧(2026-11-29 時点)

実際の設定ファイル(`backend/build.gradle`、`backend/gradle/wrapper/gradle-wrapper.properties`、`docker-compose.yml`、`frontend/package.json`)と、確認した実行環境の値です。`^` や `~` は、「その版以上の、互換性のある版」を許す書き方で、実際に入っている版は、`frontend/package-lock.json` で固定されています。

| 区分 | 技術 | バージョン | 確認元 |
|---|---|---|---|
| サーバー | Java | 25(LTS。実行環境は Temurin 25.0.5.1) | `build.gradle`(`JavaLanguageVersion.of(25)`) |
| サーバー | Spring Boot | 4.0.7 | `build.gradle` |
| サーバー | Gradle | 9.9.1 | `gradle-wrapper.properties` |
| データベース | PostgreSQL | 17(仮採用。[Q5](requirements.md) で講師に確認中) | `docker-compose.yml`(`postgres:17`) |
| データベースの実行環境 | Docker | 29.9.3 | 実行環境(`docker --version`) |
| データベースの実行環境 | Docker Compose | v5.7.1 | 実行環境(`docker compose version`) |
| 画面の実行環境 | Node.js | 26.13.1(LTS) | 実行環境(`node -v`)。2026-11-29 に、22.16.0 から更新した |
| 画面の実行環境 | npm | 11.20.0 | 実行環境(`npm -v`) |
| 画面 | React / React DOM | 19.3.1(`^19.3.1`) | `package.json` |
| 画面 | dnd-kit(`@dnd-kit/core`) | 6.3.1(`^6.3.1`) | `package.json` |
| 画面 | dnd-kit(`@dnd-kit/sortable`) | 10.0.0(`^10.0.0`) | `package.json` |
| 画面 | dnd-kit(`@dnd-kit/utilities`) | 3.2.2(`^3.2.2`) | `package.json` |
| 画面 | TypeScript | 7.0.2(`~7.0.2`) | `package.json` |
| 画面 | Vite | 8.4.0(`^8.4.0`) | `package.json` |
| 画面 | Tailwind CSS | 4.3.5(`^4.3.5`) | `package.json` |
| 画面のテスト | Vitest | 5.1.2(`^5.1.2`) | `package.json` |
| 画面のテスト | React Testing Library | 16.3.3(`^16.3.3`) | `package.json` |
| コードの品質 | oxlint | 1.94.0 以上(`^1.94.0`) | `package.json` |
| コードの品質 | Prettier | 3.10.1 以上(`^3.10.1`) | `package.json` |
| デモ動画の録画 | Playwright | 1.66.1(固定) | `package.json` |
| コードの品質 | SpotBugs(Gradle プラグイン) | 6.5.13 | `build.gradle` |
| コードの品質 | Spotless(Gradle プラグイン) | 8.11.0 | `build.gradle` |

- Spring Data JPA、Hibernate、Flyway などの、サーバー側のライブラリの版は、Spring Boot 4.0.7 が、まとめて管理している(`build.gradle` では、版を個別に指定していない)。
- dnd-kit は、React 19 に対応している(peer 依存は、react 16.8 以上)。2026-12-02 に導入した。
- `docker-compose.yml` には、古い書き方の `version:` の行を書いていない(今の Docker Compose では不要)。
- 版を上げたときは、この表も更新する。

### 2.5 現在の起動手順(開発用)
ポートは、**固定**する(データベース 5432、バックエンド 8080、フロントエンド 5173)。競合したときは、別のポートに逃げず、使用中のプロセスを止めて、既定のポートで起動する(ルールは、[CLAUDE.md](../../CLAUDE.md) の 8 章)。
1. リポジトリ直下で、`docker compose up -d` を実行する(PostgreSQL が起動し、`healthy` になるまで待つ)。
2. `backend/` で、`./gradlew bootRun` を実行する(サーバーが起動し、Flyway が未適用のテーブル定義を適用する)。
   - 動作確認用のテストデータを入れるときは、`./gradlew bootRun --args='--spring.profiles.active=dev'` で起動する(`dev` プロファイル。タスクが空のときだけ、12 件が入る)。通常の起動では、入らない。
   - API の確認方法は、[タスク API](../api/tasks.md)、[列 API](../api/columns.md) を参照する。
3. 画面(React)を起動する。`frontend/` で、次を実行し、ブラウザで `http://localhost:5173` を開く(バックエンドを、先に起動しておく。`/api` への通信は、Vite が 8080 番へ中継する)。
   ```
   cd frontend
   npm install      # 最初の 1 回と、ライブラリを足したときだけ
   npm run dev
   ```
   - テスト: `npm run test`、コードの検査: `npm run lint`、書式の確認: `npm run format:check`、ビルド: `npm run build`。まとめて実行: `npm run check`。サーバー側は `./gradlew check`。
   - Windows では、Git Bash ではなく、**PowerShell** で実行する(Git Bash だと、パスの表記の違いで、テストが動かないことがある)。
4. 止めるときは、画面とサーバーを終了し(`Ctrl + C`)、`docker compose down` を実行する(データは `pgdata` に残る)。

※ 同じ手順を、リポジトリ直下の [README.md](../../README.md) にも書いている([非機能要件](non-functional.md) の R-2)。手順を変えたときは、両方を更新する。

## 3. 検討した代替案

| 区分 | 代替案 | 採用しなかった理由 |
|---|---|---|
| 画面 | Next.js | **対象外**。講師から、今回は使わない方針の指定があった。サーバー側の機能は、Spring Boot が担う |
| 画面 | HTML / CSS / JavaScript のみ | 当初の案。画面イメージの確認用プロトタイプ(`prototype/`)としては使ったが、本番には React を使う |
| サーバー | Node.js + Express | 当初の案。講師から Spring Boot の指定があったため変更した |
| データベース | MySQL | 当初の案。講師から PostgreSQL の指定があったため変更した |
| データベース | SQLite / H2 | 設定は簡単だが、指定の PostgreSQL に合わせる |
| データベース | Supabase などのクラウド DB | 外部サービスのアカウントが必要で、データを自分の PC に置く方針と合わない |
| データ保存 | localStorage(ブラウザ内の保存) | 「実際のデータベースで運用したい」という要望に合わないため、変更した(プロトタイプでのみ使用) |
| ビルド | Maven | 使えるが、今回は Gradle を使う方針のため採用しない |
| スタイル | 通常の CSS / CSS Modules | 使えるが、Tailwind CSS を使う方針のため採用しない |
| DB アクセス | MyBatis | 使えるが、Spring Boot では JPA が標準的。SQL を細かく制御したくなったら、検討する |
| ドラッグ&ドロップ | ブラウザ標準の API(HTML5 Drag and Drop) | ライブラリなしで実現できるが、React では状態との連携が複雑になりやすい。dnd-kit のほうが扱いやすい |
| 状態管理 | Redux など | 1画面・小規模なので、過剰になる |

## 関連文書
- 構成の全体像:[データの整理](data-concept.md)(システム構成図)
- 動作環境・保守性:[非機能要件](non-functional.md)
