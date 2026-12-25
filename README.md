# タスク管理アプリ

期限・優先度・進み具合を、1つの画面で把握できる、Trello 風の Web アプリです。タスクを「カード」にして、「未着手」「進行中」「完了」の列に並べて管理します。

![追加、編集、移動、並び替え、絞り込み、検索、削除まで、一通りの操作の様子](docs/images/demo.gif)

約1分の動画で、できることを一通り見られます(くり返し再生します)。画面の下の番号は、次の場面を表します。

| 番号 | 場面 |
|---|---|
| 1 | タスクを追加する(タイトルと期限) |
| 2 | カードを開いて編集する(説明と優先度) |
| 3 | ドラッグ&ドロップで、「未着手」から「進行中」へ移す |
| 4 | 同じ列の中で、順番を入れ替える |
| 5 | 終わったカードを、「完了」へ移す |
| 6 | 列ごとに、優先度順・期限順で並び替える |
| 7 | 期限切れのタスクだけを表示する |
| 8 | タイトルで検索し、優先度でも絞り込む |
| 9 | 確認してから、削除する |

スクールの課題として、要件定義から段階的に作っています。手元の PC と AWS の両方で動くことを確認しています。AWS の環境は、費用を抑えるため、使うときだけ作ります(ふだんは削除しています)。

| 知りたいこと | 見る場所 |
|---|---|
| 何ができるか | [主な機能](#主な機能)、[画面](#画面) |
| どう作られているか | [システム構成](#システム構成) |
| 自分の PC で動かしたい | [手元で動かす](#手元で動かす) |
| AWS で動かしたい | [AWS で動かす](#aws-で動かす) |
| 設計を詳しく知りたい | [文書](#文書) |

## 主な機能

| 機能 | 内容 |
|---|---|
| ボード表示 | 「未着手」「進行中」「完了」の列に、カードを並べて表示する |
| 追加・編集・削除 | タイトル、説明、優先度、期限、列を管理する。削除の前には、確認が出る |
| ドラッグ&ドロップ | 列の間の移動と、列の中の並び替え。入る場所を、横線で示す |
| 列ごとの並び替え | 「手動」「優先度順」「期限順」を、列ごとに選ぶ。選んだ順は保存される |
| 期限の強調 | 期限切れと、3日以内のカードを、色で強調する。件数を押すと、そのカードだけを表示する |
| 検索・絞り込み | タイトルで検索し、優先度で絞り込む |
| 自動保存 | 操作するたびに、データベースへ保存する |

列の追加・名前の変更・削除は、今の課題では扱わないため、保留にしています(未実装)。

## 画面

タスクは、すべて見本です。

| ボード | タスクの編集 |
|---|---|
| ![3つの列にカードが並んだボード](docs/images/board.png) | ![タスクの編集ダイアログ](docs/images/edit.png) |

| ドラッグ&ドロップ | 検索 |
|---|---|
| ![カードを別の列へ動かしている様子。入る場所が横線で示されている](docs/images/drag.png) | ![「API」で検索し、13件中2件を表示した画面](docs/images/search.png) |

<details>
<summary>ほかの画面を見る(削除の確認)</summary>

![タスクの削除の確認ダイアログ](docs/images/delete.png)

</details>

## システム構成

画面、API、DB の3つに分かれています。AWS では、画面と API を1台の EC2(サーバー)に、DB を RDS(データベースのサービス)に置きます。

```mermaid
flowchart LR
    U[ブラウザ] -->|HTTP| N
    subgraph EC2
        N[nginx<br>画面を配信] -->|/api| A[Spring Boot<br>API]
    end
    A -->|暗号化して接続| R[(RDS<br>PostgreSQL)]
```

手元の PC では、nginx の代わりに Vite(画面の開発用サーバー)が、RDS の代わりに Docker の PostgreSQL が動きます。

| 部分 | 技術 |
|---|---|
| 画面 | React 19、TypeScript 7、Vite 8、Tailwind CSS 4、dnd-kit |
| API | Java 25、Spring Boot 4.0、Spring Data JPA、Flyway、Gradle |
| DB | PostgreSQL 17 |
| AWS の構築 | Terraform |

技術を選んだ理由とバージョンの一覧は、[技術選定](docs/requirements/tech-stack.md)にあります。

## 手元で動かす

Windows の PowerShell 用の手順です。ターミナルは、どれもリポジトリの直下で開きます。

**必要なもの:** Docker Desktop、Java 25(JDK)、Node.js 26

### 1. 準備する(初回だけ)

```powershell
cd frontend
npm install
```

### 2. 起動する

DB、API、画面の順に起動します。API と画面は、動かしている間ターミナルを使い続けるので、それぞれ別のターミナルで実行します。

```powershell
# DB(「Healthy」と出るまで待つ)
docker compose up -d --wait
```

```powershell
# API
cd backend
./gradlew bootRun
```

```powershell
# 画面
cd frontend
npm run dev
```

API のターミナルに `Tomcat started on port 8080` と出たら、 http://localhost:5173 を開いてください。

ポートは、DB が 5432、API が 8080、画面が 5173 で固定です。ほかのソフトが使っているときは、そのソフトを止めてから起動します。

### 3. 見本のタスクを入れる(任意)

API を `Ctrl + C` で止めて、次のコマンドで起動し直します。

```powershell
cd backend
./gradlew bootRun --args='--spring.profiles.active=dev'
```

12件のタスクが入ります。タスクが1件でもあるときは、入りません。**一度このコマンドで起動したら、次からも、API は同じコマンドで起動してください。** 手順2のコマンドに戻すと、見本を入れた記録と合わず、起動時にエラーになります。

### 4. 止める

API と画面を `Ctrl + C` で止めてから、DB を止めます。

```powershell
docker compose down
```

登録したタスクは残ります。次からは、手順2だけで起動できます(見本のタスクを入れたときは、API だけ手順3のコマンドを使います)。

テストの実行、バックアップ、フォルダの構成は、[開発の手引き](docs/development.md)にあります。

## AWS で動かす

作成と削除は Terraform で、アプリの配置はスクリプトで行います(Windows の PowerShell 用です)。

> **料金がかかります。** 作成してから削除するまで続きます。先に、AWS の請求の画面で、クレジットの残高と予算アラートを確認してください。

### 1. 準備する(初回だけ)

1. 「手元で動かす」の手順1を済ませます。
2. Terraform 1.17 以上を入れ、AWS CLI でログインします(Terraform から AWS を操作できる状態にします)。
3. このアプリ専用の SSH 鍵を作ります。

   ```powershell
   ssh-keygen -t ed25519 -f "$HOME\.ssh\taskapp"
   ```

4. [infra/terraform.tfvars.example](infra/terraform.tfvars.example) と同じ場所に `terraform.tfvars` を作り、`my_ip_cidr` に自分のグローバル IP を書きます。**アプリに接続できるのは、この IP からだけです。** このファイルは Git に入りません。
5. Terraform の部品を取得します。

   ```powershell
   terraform -chdir=infra init
   ```

### 2. 使う

| したいこと | 方法 |
|---|---|
| 作る | `terraform -chdir=infra apply` |
| アプリを配置する(コードを変えたあとの更新も) | [デプロイ手順](docs/deploy/aws-deploy-steps.md)に沿って進める |
| URL を調べる | `terraform -chdir=infra output -raw app_url` |
| 消す | `terraform -chdir=infra destroy` |

- **作る・消す**: 実行する内容が表示されます。よく読んでから `yes` と入力してください。
- **注意**: 消すと、AWS 上のタスクもすべて消えます。控えは残りません。

安全のための決まりと、詳しいしくみは、[インフラ構成](docs/deploy/infrastructure.md)にあります。

## 文書

| 種類 | 文書 |
|---|---|
| 何を作るか | [要件定義書](docs/requirements/requirements.md)、[機能要件](docs/requirements/functional.md)、[画面仕様](docs/requirements/screens.md)、[ユースケース](docs/requirements/usecases.md)、[非機能要件](docs/requirements/non-functional.md) |
| どう作るか | [技術選定](docs/requirements/tech-stack.md)、[データの整理](docs/requirements/data-concept.md)、[タスク API](docs/api/tasks.md)、[列 API](docs/api/columns.md)、[インフラ構成](docs/deploy/infrastructure.md)、[デプロイ手順](docs/deploy/aws-deploy-steps.md) |
| 開発と確認 | [開発の手引き](docs/development.md)、[開発ルール](docs/development-workflow.md)、[プラン一覧](docs/plans/README.md)、[デモ動画の録画の手順](docs/demo-recording.md) |

すべての文書は、[ドキュメント一覧](docs/README.md)から探せます。

## 使っている部品とライセンス

<details>
<summary>主な部品の一覧を見る</summary>

| 部品 | 使う場所 | ライセンス |
|---|---|---|
| React(`react`、`react-dom`) | 画面 | MIT |
| dnd-kit(`@dnd-kit/core` など) | ドラッグ&ドロップ | MIT |
| Tailwind CSS | 画面の見た目 | MIT |
| Vite | 画面のビルドと、開発用サーバー | MIT |
| TypeScript(開発のときだけ) | 画面のコードの型の確認 | Apache-2.0 |
| Spring Boot | API | Apache-2.0 |
| Flyway | DB のテーブルの作成と変更 | Apache-2.0 |
| PostgreSQL JDBC Driver | API から DB への接続 | BSD-2-Clause |
| Playwright(開発のときだけ) | 操作の録画 | Apache-2.0 |

</details>
