# ドキュメント一覧

タスク管理アプリ(Trello風)のドキュメントです。まず、[要件定義書](requirements/requirements.md)から読んでください。

## 要件定義(What:何を作るか)

| 順番 | 文書 | 内容 |
|---|---|---|
| 1 | [要件定義書](requirements/requirements.md) | 背景・課題・効果、範囲、全体像、未決事項(**入口**) |
| 2 | [機能要件と受け入れ条件](requirements/functional.md) | 機能の一覧(F-xx)と、完成の判断条件 |
| 3 | [ユースケースと操作フロー](requirements/usecases.md) | 利用者が何をするか、操作の流れ |
| 4 | [画面仕様](requirements/screens.md) | 画面レイアウト、動作、遷移、状態 |
| 5 | [データの整理](requirements/data-concept.md) | 概念ER図、データフロー、システム構成 |
| 6 | [非機能要件とリスク](requirements/non-functional.md) | 性能・環境・セキュリティなど |
| 7 | [技術選定](requirements/tech-stack.md) | 使う技術と、その理由 |

## API 仕様(How:どう作るか)

実装した API の仕様です(`docs/api/`)。

| 文書 | 内容 |
|---|---|
| [タスク API](api/tasks.md) | タスクの一覧・検索・詳細(GET)、登録(POST)、更新(PUT)、並べ替え(PATCH)、削除(DELETE) |
| [列 API](api/columns.md) | 列の一覧(GET)、列ごとの並び順の選択の更新(PATCH) |

## 基本設計(How:どう作るか)
これから作成します(`docs/design/`)。予定:詳細ER図・テーブル定義(`database.md`)、バリデーションルール(`validation.md`)。API 仕様は、上の `docs/api/` にあります。

## デプロイ(Deploy)

| 文書 | 内容 |
|---|---|
| [インフラ構成](deploy/infrastructure.md) | AWS の構成図、部品の役割、安全の方針、フォルダ構成(`infra/`、`deploy/`)、運用の方針 |
| [EC2 へのデプロイ手順](deploy/aws-deploy-steps.md) | ビルド、送付、初回だけテストデータを入れて起動、`dev` なしへの切り替え、確認 |

## 開発とデモ動画

| 文書 | 内容 |
|---|---|
| [開発の手引き](development.md) | テストと検査のコマンド、ポート、バックアップ、フォルダの構成 |
| [開発ルール](development-workflow.md) | 作業の進め方(イシュー・ブランチ・PR) |
| [デモ動画の録画の手順](demo-recording.md) | README に載せている GIF を、Playwright で録画し直す手順 |

## 作業の計画(Plans)
作業ごとの計画と進み具合は、[プラン一覧](plans/README.md)にあります。新しい作業を始める前に、読んでください。

## 書き方のルール
- 詳細は**1か所だけ**に書き、他の文書は ID(F-01、UC-01 など)やリンクで参照する。
- 各文書の先頭に、版・更新日・状態を書く。
- 図は Mermaid 記法で書く(GitHub 上で図として表示される)。
