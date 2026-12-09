# Terraform で RDS を追加し、EC2 からだけ接続できるようにする(段階 2)

イシュー #99

## 背景
タスク管理アプリ用の RDS(AWS が運用するデータベース)を作り、EC2 からだけ接続できることを確認して報告する。
段階 1(#97)の資源は `destroy` 済み(Terraform の記録は空)なので、EC2 もあわせて作り直す。
Java コースの StudentManagement の資源には、触らない。

## 変更内容
`infra/main.tf` に追加する(`default_tags` の `Project=taskapp` が自動で付く)。
- 非公開サブネット 2 つ: `10.0.11.0/24`(1a)、`10.0.12.0/24`(1c)。インターネットへの経路なし。RDS は 2 区画が必須。
- DB サブネットグループ。
- DB 用セキュリティグループ `taskapp-db-sg`: 入口は **5432 番を、EC2 のグループ `taskapp-sg` からだけ**(IP の指定はしない)。
- RDS: PostgreSQL 17(手元の Docker と同じ系統)、`db.t4g.micro`、20GB gp3、暗号化、`publicly_accessible = false`、単一 AZ、DB 名 `taskmanagement`。
- パスワードは `manage_master_user_password = true`(AWS の Secrets Manager という保管庫が自動生成。コード、Terraform の記録、チャットに出ない)。
- 学習用の設定: `backup_retention_period = 0`、`skip_final_snapshot = true`、`deletion_protection = false`(削除するとデータも消える)。
- `user_data` に `postgresql17`(接続確認用のコマンド `psql`)を追加。

`infra/outputs.tf`: RDS の接続先と、パスワードの保管先の ID を出力する。

## 手順
1. イシュー作成 → `main` を更新 → ブランチ `feature/#<番号>-terraform-rds`
2. このプランを `docs/plans/terraform-rds.md` に保存し、索引に追加
3. コード追加 → `terraform fmt` / `validate`
4. `terraform plan` を提示し、**了承を得てから** `apply`(`terraform.tfvars` の自分の IP が今と違う場合は、更新してもらう)
5. 動作確認(下記)→ 報告
6. **了承を得てから** `terraform destroy`
7. コミット → PR(マージは指示があるときだけ)

## 確認方法
| 確認 | 方法 | 期待する結果 |
|---|---|---|
| EC2 から接続できる | `~/.ssh/taskapp` で SSH し、`psql` で `select version();` | 成功 |
| 読み書きできる | 一時テーブルの作成・挿入・参照 | 成功(後に残らない) |
| 通信が暗号化されている | `psql` の `\conninfo` | SSL |
| 外部に公開していない | `aws rds describe-db-instances` | `PubliclyAccessible: false` |
| 入口が EC2 だけ | `aws ec2 describe-security-groups` | 5432 番の許可元が `taskapp-sg` のみ |
| 自分の PC からは接続できない | `Test-NetConnection <接続先> -Port 5432`(利用者が実行) | 失敗 |

- パスワードは、保管庫から取り出して SSH の標準入力へ直接渡し、画面やファイルに残さない。
- SSH は、作った EC2 に対してだけ使う。

## 料金と注意
- 作っている間は、EC2・RDS・ディスク・公開 IP・Secrets Manager の料金がかかる(クレジット消費)。確認後すぐ削除すれば、少額の見込み。
- 解説書 `docs/deploy/aws-deploy-guide.md` は「RDS は使わない」構成なので、この作業と食い違う。修正は別のイシューにする。(のちに、ガイドを削除し、[インフラ構成](../deploy/infrastructure.md)に置き換えた。#105)
- 講座で指定の構成(DB の種類など)がある場合は、承認の前に教えてほしい。

## 対象外
アプリのデプロイ(段階 3)、解説書の修正、StudentManagement の資源。

## 進捗
- [x] イシューとブランチ
- [x] コード作成
- [x] `plan` / `apply` / 確認(2026-12-08。EC2 から PostgreSQL 17.9 に TLS 1.3 で接続し、読み書きできた。PC からの 5432 番は失敗。SSH の鍵にパスフレーズがあるため、接続テストは利用者が実行)
- [x] 追加の実地テスト(同じ EC2 から `taskapp-sg` を外すと応答なし、戻すと接続可。終了後、`terraform plan` は差分なし)
- [x] `destroy`(17 個すべて削除。RDS のスナップショット、ディスク、保管庫の秘密も残っていない)
- [x] PR(マージ待ち)
