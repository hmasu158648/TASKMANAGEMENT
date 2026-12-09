# インフラ構成(AWS)

| 項目 | 内容 |
|---|---|
| 版 | 0.1 |
| 更新日 | 2026-12-09 |
| 状態 | AWS 上で動作確認済み(使うときだけ作り、終わったら `terraform destroy` で消す運用) |
| 上位文書 | [要件定義書](../requirements/requirements.md) |

> この文書は、**構成の全体像と、方針**を残すものです。サイズや番号などの細かい設定値は、変わりやすいため書きません。**正確な値は、コード([infra/](../../infra/))を見てください。**
> 作業の手順は、[EC2 へのデプロイ手順](aws-deploy-steps.md)にあります。

## 1. 構成図

```mermaid
flowchart LR
    U["🧑 ブラウザ<br>(自分の IP だけ許可)"] -->|"HTTP :80"| SG1{"セキュリティグループ<br>(app)"}
    subgraph VPC["VPC(自分専用のネットワーク)"]
        subgraph PUB["公開サブネット"]
            subgraph EC2["EC2 1 台"]
                N["nginx<br>画面のファイルを返す<br>/api を中継"]
                B["Spring Boot<br>127.0.0.1:8080<br>(外には出さない)"]
                N -->|"/api"| B
            end
        end
        subgraph PRI["非公開サブネット(2 区画)"]
            R[("RDS<br>PostgreSQL")]
        end
        SG2{"セキュリティグループ<br>(db)"}
        B -->|"5432"| SG2 --> R
    end
    SG1 --> N
    SM["Secrets Manager<br>DB のパスワード"] -.->|"IAM ロールで読む"| EC2
    IGW["インターネットゲートウェイ"] --- PUB
```

- **画面と API は、nginx が、同じ場所(80 番)に見せる**ので、CORS(別の場所からの通信の許可)は不要。
- **バックエンドは、EC2 の中(127.0.0.1)だけ**で待ち受ける。外から直接は、つながらない。
- **DB は、非公開サブネット**にあり、インターネットへの経路がない。EC2 からだけ接続できる。

## 2. 部品の役割

| 部品 | 役割 |
|---|---|
| VPC | 自分専用のネットワーク |
| 公開サブネット / インターネットゲートウェイ / ルートテーブル | EC2 を、インターネットにつなぐ区画と出入口 |
| 非公開サブネット(2 区画) | RDS を置く、インターネットへの経路がない区画(RDS は、2 区画が必須) |
| EC2(小型 1 台) | nginx と Spring Boot を動かす。Java・nginx・`psql` は、初回起動時に自動で導入される |
| RDS(PostgreSQL 17。小型・単一 AZ) | データの保存先。手元の Docker と同じ系統のバージョン |
| セキュリティグループ(2 つ) | 通信の許可ルール(門番)。`app`(EC2 用)と `db`(RDS 用) |
| IAM ロール / インスタンスプロファイル | EC2 が、DB のパスワード 1 件だけを、Secrets Manager から読めるようにする権限 |
| Secrets Manager | DB のパスワードの保管庫。AWS が自動で作り、コードにも記録にも出ない |
| キーペア | EC2 に SSH で入るための公開鍵(秘密鍵は、PC から出さない) |

## 3. 通信と安全の方針

| 方針 | 内容 |
|---|---|
| 入口を絞る | 80 番(画面)と 22 番(SSH)は、**自分の IP からだけ**許可する。IP が変わったら、`terraform.tfvars` を更新して、反映し直す |
| DB を隠す | RDS は、`publicly_accessible = false`。5432 番は、**EC2 のセキュリティグループからだけ**許可する(IP は指定しない) |
| 秘密を残さない | DB のパスワードは、Secrets Manager が管理する。ファイル・Git・チャットに書かない。EC2 の中で取り出し、`/etc/taskapp.env`(権限 600)に書く |
| 暗号化 | EBS と RDS のディスクは、暗号化する。EC2 の情報取得は、安全な方式(IMDSv2)を必須にする。DB の通信は、SSL |
| **HTTP のみ** | 画面との通信は、暗号化されない(HTTPS は、今回の対象外)。**個人情報・秘密情報は、入れない**。ログイン機能もないため、**自分の IP 以外に、公開しない** |
| 学習用の設定 | RDS は、バックアップなし・最終スナップショットなし・削除保護なし。**消すと、データも消える**。本番に使うなら、変更が必要 |
| 記録は PC に置く | Terraform の記録(`terraform.tfstate`)は、この PC のファイルだけ(共有の保管場所や、同時実行の鎖はない)。**PC を失うと、作った資源を Terraform で管理できなくなる**。1 人で、使う間だけ作る運用のため、今は、この形 |
| 最新のイメージを使う | EC2 のイメージ(AMI)は、「最新の Amazon Linux 2023」を、実行のたびに調べる。**新しい版が出たあとの `plan` で、EC2 の作り直し(`-/+`)が表示されることがある**。表示されたら、`apply` の前に、よく読む(作り直すと、EC2 の中のファイルは消えるが、DB のデータは残る) |

## 4. フォルダ構成

| 場所 | 内容 |
|---|---|
| `infra/main.tf` | AWS の資源の定義(ネットワーク、門番、EC2、RDS、IAM ロール) |
| `infra/variables.tf` | 外から入れる値の定義(自分の IP、SSH の公開鍵の場所) |
| `infra/outputs.tf` | 作成後に表示する値(公開 IP、画面の URL、DB の接続先など。パスワードは出さない) |
| `infra/terraform.tfvars` | **自分用の設定値**(自分の IP など)。**Git に入れない**(`terraform.tfvars.example` が見本) |
| `infra/.terraform.lock.hcl` | 使う部品(プロバイダー)のバージョンの記録。Git に入れる |
| `infra/terraform.tfstate` | Terraform が「何を作ったか」の記録。秘密が入ることがあるため、**Git に入れない** |
| `deploy/build.ps1` | PC で、バックエンドの jar と画面をビルドする |
| `deploy/remote-setup.sh` | EC2 で、DB の接続設定(`/etc/taskapp.env`)を作る。初回だけ `dev` ありで、テストデータを入れる |
| `deploy/remote-install.sh` | EC2 で、jar と画面を入れ替えて、再起動する |
| `deploy/out/` | ビルドの成果物(Git に入れない) |

## 5. デプロイの流れ(概要)

1. `terraform apply` で、EC2・RDS などを作る(`plan` の結果を、人が読んでから)。
2. PC でビルドし(`deploy/build.ps1`)、EC2 に送る(`scp`)。
3. EC2 で設定ファイルを作り、起動する。**初回だけ、`dev` ありで起動して、テストデータ 12 件を入れる。**
4. `dev` なしに切り替える。以後は、テストデータが入り直らない(Flyway の「見つからない」エラーを避ける設定は、スクリプトが自動で書く)。

詳しい手順は、[EC2 へのデプロイ手順](aws-deploy-steps.md)を見てください。

## 6. 運用の方針

### 費用
- **使う間だけ作り、終わったら `terraform destroy` で消す。** EC2・RDS・公開 IP・Secrets Manager は、動かしている間、料金がかかる(つけっぱなしだと、月に数千円規模)。
- 特典のクレジットで、まかなう。**クレジットが尽きると、止まらずに、請求が始まる**ため、予算アラート(複数段階)と、クレジットの残高・期限の定期的な確認が、安全装置になる。
- 消したあとは、AWS CLI の読み取りだけのコマンド(`aws ec2 describe-instances`、`aws rds describe-db-instances` など)で、**残っていないことを確認する**。

### AI(Claude Code)に任せるときのルール
1. `terraform plan` の結果は、**人が必ず読む**。要約だけで、`apply` に進まない。予想外の削除(`-`)や作り直し(`-/+`)があれば、止める。
2. `terraform apply` と `terraform destroy` は、**毎回、人が承認する**。
3. パスワード・アクセスキーを、チャットに貼らない・ファイルに書かない・Git に入れない(このリポジトリは公開)。
4. 作業の前に、`aws sts get-caller-identity` で、**どのアカウントか**を確認する。
5. このプロジェクトのルール([CLAUDE.md](../../CLAUDE.md))どおり、イシュー → ブランチ → PR で進める。
6. 別の用途の AWS 資源(同じアカウントにある、他の講座用のもの)には、触れない。

## 関連文書
- 手順:[EC2 へのデプロイ手順](aws-deploy-steps.md)
- 構成の全体像(アプリ):[データの整理](../requirements/data-concept.md)
- 使う技術:[技術選定](../requirements/tech-stack.md)
- 動作環境・セキュリティ:[非機能要件](../requirements/non-functional.md)
- 経緯:[プラン一覧](../plans/README.md)
