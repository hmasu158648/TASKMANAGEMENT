<div align="center">

# 📋 タスク管理アプリ(Trello 風)

**期限・優先度・進み具合を、1 つの画面で、一目で把握する**<br>
個人用のタスク管理アプリです。

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.0-6DB33F?logo=springboot&logoColor=white)
![Java](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)

[画面](#-画面) ・ [主な機能](#-主な機能) ・ [構成](#-システム構成) ・ [使っている技術](#-使っている技術) ・ [起動の手順](#-起動の手順) ・ [ドキュメント](#-ドキュメント)

</div>

---

タスクを「カード」にして、「列」(未着手 / 進行中 / 完了)に並べて管理します。自分の PC(localhost)だけで動かします。インターネットには公開しません。

> [!NOTE]
> スクールの課題として、要件定義から、段階的に作っています。要件の全体は、[要件定義書](docs/requirements/requirements.md)にあります。

## 🖼 画面

<p align="center">
  <img src="docs/images/board.png" alt="ボード画面。未着手・進行中・完了の 3 つの列にカードが並び、上部に期限切れの件数、検索欄、優先度の絞り込みがある" width="900">
</p>

<p align="center"><sub>開発用のテストデータを表示したボード画面</sub></p>

## ✨ 主な機能

| 機能 | 内容 |
|---|---|
| 🗂 **ボード表示** | 「未着手」「進行中」「完了」の列に、カードを並べて表示 |
| ✏️ **タスクの追加・編集・削除** | 追加ダイアログと詳細ダイアログで入力。削除の前には、確認を表示 |
| 🖱 **ドラッグ&ドロップ** | 列の間の移動と、列内の並び替え。入る場所は、横線で表示 |
| ↕️ **列ごとの並び替え** | 「手動」「優先度順」「期限順」を、列ごとに選択(選択は保存される) |
| ⏰ **期限の強調** | 期限切れと、3 日以内のカードを色で強調。件数を押すと絞り込み |
| 🔍 **検索と絞り込み** | タイトル検索と、優先度の絞り込み |
| 💾 **自動保存** | 操作のたびに、データベースへ保存 |

> **今後の予定**: 列の追加・名前変更・削除は、今の課題では扱わないため、**保留**(未実装)です。

## 🧩 システム構成

```mermaid
flowchart LR
    U["🧑 ブラウザ"] --> F["画面<br>React + Vite<br>:5173"]
    F -->|"REST API (JSON)"| B["サーバー<br>Spring Boot<br>:8080"]
    B -->|"JPA / Flyway"| D[("PostgreSQL<br>Docker<br>:5432")]
```

## 🛠 使っている技術

| 区分 | 技術 |
|---|---|
| 画面 | React 19 + TypeScript 7、Vite 8、Tailwind CSS 4、dnd-kit(ドラッグ&ドロップ) |
| サーバー | Java 25 + Spring Boot 4.0、Gradle 9.9.1、Spring Data JPA、Flyway |
| データベース | PostgreSQL 17(Docker Compose で起動) |

バージョンの一覧と、選んだ理由は、[技術選定](docs/requirements/tech-stack.md)にあります。

## 🚀 起動の手順

### 必要な環境

| 道具 | 内容 |
|---|---|
| Docker 29(Docker Desktop など)と Docker Compose v5 | PostgreSQL を起動するために使う |
| Java 25(JDK) | バックエンドを動かす |
| Node.js 26(LTS)と npm | フロントエンドを動かす |
| Git | ソースの管理 |

> [!IMPORTANT]
> ポートは**固定**です。別のポートでは、起動しないでください(画面の通信が、この番号を前提にしているため)。

| 対象 | ポート |
|---|---|
| データベース(PostgreSQL) | 5432 |
| バックエンド(Spring Boot) | 8080 |
| フロントエンド(Vite) | 5173 |

### 1. データベース

リポジトリの直下で、実行します。`healthy` になるまで、少し待ちます。

```bash
docker compose up -d
```

### 2. バックエンド

```bash
cd backend
./gradlew bootRun
```

動作確認用の、テストデータ(タスク 12 件)を入れたいときは、`dev` プロファイルで起動します。タスクが空のときだけ、入ります。

```bash
./gradlew bootRun --args='--spring.profiles.active=dev'
```

### 3. フロントエンド

別のターミナルで、実行します。

```bash
cd frontend
npm install      # 最初の 1 回と、ライブラリを足したときだけ
npm run dev
```

ブラウザで、`http://localhost:5173` を開きます。**バックエンドを、先に起動しておいてください。**

### 4. 止めるとき

画面とサーバーを、`Ctrl + C` で終了し、データベースを止めます。データは、残ります。

```bash
docker compose down
```

## ✅ テストと検査

<details>
<summary><b>コマンドの一覧を開く</b></summary>

<br>

| 対象 | コマンド |
|---|---|
| バックエンドのテストと検査(まとめて) | `cd backend` → `./gradlew check` |
| バックエンドのテスト | `cd backend` → `./gradlew test` |
| 画面のテストと検査(まとめて) | `cd frontend` → `npm run check` |
| フロントエンドのテスト | `cd frontend` → `npm run test` |
| コードの検査(oxlint) | `npm run lint` |
| 書式の確認(Prettier) | `npm run format:check` |
| ビルド | `npm run build` |

**Windows では、フロントエンドのコマンドを、Git Bash ではなく、PowerShell で実行してください。** Git Bash だと、パスの表記の違いで、テストが動かないことがあります。

</details>

<details>
<summary><b>データベースのバックアップ</b></summary>

<br>

PostgreSQL の標準の道具 `pg_dump` で、データをファイルに書き出せます。詳しくは、[非機能要件](docs/requirements/non-functional.md)(リスク R-1)を参照してください。

</details>

<details>
<summary><b>フォルダの構成</b></summary>

<br>

| フォルダ | 内容 |
|---|---|
| `backend/` | バックエンド(Java + Spring Boot) |
| `frontend/` | フロントエンド(React + TypeScript) |
| `docs/` | 要件定義、API、プラン、開発ルール |
| `prototype/` | 画面イメージ確認用の、最初のプロトタイプ(HTML / CSS / JavaScript。本番では使わない) |
| `docker-compose.yml` | PostgreSQL の起動設定(ローカル開発専用) |
| `.claude/` | Claude Code の設定(ルール、フック、スキル) |

</details>

## 📚 ドキュメント

| 知りたいこと | 文書 |
|---|---|
| 文書の全体の一覧 | [ドキュメント一覧](docs/README.md) |
| 何を作るか(機能、画面、データ) | [要件定義書](docs/requirements/requirements.md) |
| 使う技術とバージョン | [技術選定](docs/requirements/tech-stack.md) |
| API の使い方 | [タスク API](docs/api/tasks.md)、[列 API](docs/api/columns.md) |
| 作業の計画と進み具合 | [プラン一覧](docs/plans/README.md) |
| 作業の進め方(イシュー・ブランチ・PR) | [開発ルール](docs/development-workflow.md) |

## 🔁 開発の進め方

すべての作業を、次の順番で行います。`main` ブランチへの直接のコミットは、禁止です。

```
イシュー作成 → ブランチ作成 → 実装 → コミット → プルリクエスト作成 → マージ
```

詳しくは、[開発ルール](docs/development-workflow.md)を参照してください。
