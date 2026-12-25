# アプリを AWS(EC2 + RDS)にデプロイする(段階 3)

イシュー: A(インフラ)#101、B(デプロイ手順)#102

## 背景
段階 1・2(#97・#99)で、Terraform により VPC・EC2・RDS を作る仕組みができた。確認のあとで `destroy` 済みのため、AWS 上には、今、このアプリの資源がない(2026-12-09 に AWS CLI で確認)。
この段階で、画面とバックエンドを EC2 に載せ、RDS につないで、ブラウザから使えるようにする。Java コースの StudentManagement の資源には、触らない。

ユーザーの決定(2026-12-09): Terraform で作り直して進める。テストデータは、**初回の 1 回だけ**入れ、以後は入れない。

## 構成
```
ブラウザ ─ HTTP:80(自分の IP だけ許可)→ EC2 [nginx] ─ /      → 画面の静的ファイル(frontend/dist)
                                                └ /api/* → 127.0.0.1:8080 [Spring Boot] ─ 5432 → RDS(EC2 からだけ)
```
- ビルドは、PC で行う(t3.micro のメモリ 1GB では、Gradle のビルドが厳しいため)。jar と `dist` を EC2 へ送る。
- 画面と API は、nginx で同じ場所(80 番)に見える → CORS 不要。バックエンドは `127.0.0.1` だけで待ち受ける。
- パスワードは、ファイルに書かない。EC2 に付ける IAM ロールで、Secrets Manager から取り出し、環境変数で渡す。`application-prod.yml` は作らない。

## テストデータ(初回だけ)
- 初回の起動だけ `dev` プロファイルで起動する(Flyway が `db/testdata` も適用し、12 件が入る)。
- 確認したら、`dev` なしに切り替えて再起動する。以後は、テストデータの SQL が読み込まれない。
- 適用済みの `R__test_data` が見つからず、起動に失敗する場合は、環境変数 `SPRING_FLYWAY_IGNORE_MIGRATION_PATTERNS=repeatable:missing` を足す(コードは変えない)。
- 講師の例(`sql.init.mode: always` → `never`、`ddl-auto: update`、パスワードを直接記載)は、採用しない。`sql.init.mode` は `data.sql` 用で Flyway には効かない。`ddl-auto: update` は Flyway と表の管理がぶつかる。パスワードは、公開リポジトリに書かない。

## 変更内容
**A(#101): `infra/`** — EC2 用の IAM ロール(Secrets Manager の、この DB のパスワード 1 件だけ読める)、`user_data`(nginx の設定、`/opt/taskapp`、systemd の設定)、出力の追加。
**B(#102): `deploy/`、`docs/`** — `build.ps1`(ビルド)、`remote-setup.sh`(EC2 で `/etc/taskapp.env` を作る)、送付・起動・切り替えの手順書。

## 確認方法
| 確認 | 方法 | 期待する結果 |
|---|---|---|
| バックエンドの起動 | EC2 で `journalctl -u taskapp` | `Tomcat started on port 8080`、Flyway の適用 |
| DB | `psql` で `select count(*) from task;` | 12 件 |
| 画面 | ブラウザで `http://<公開 IP>/` | 12 件が表示され、追加・移動・削除できる |
| 初回だけの投入 | `dev` なしで再起動し、1 件削除して、もう一度再起動 | 起動でき、削除したタスクが戻らない |
| 公開範囲 | `aws ec2 describe-security-groups` | 80・22 番は自分の IP だけ、5432 番は EC2 のグループだけ |

- Claude の `curl` は、`http://localhost:8080/` 宛だけ(CLAUDE.md)。EC2 への HTTP 確認は、利用者のブラウザで行う。SSH の鍵にパスフレーズがあるため、`ssh` / `scp` も、利用者が実行する。

## 注意
- 費用: 動かしている間は、クレジットを消費する。確認後は、了承を得て、早めに `terraform destroy` する。
- HTTP のみ(暗号化なし)。秘密情報・個人情報は、入れない。
- 要件定義書の「インターネットには公開しない」と、解説書(RDS を使わない構成)との食い違いは、別のイシューで直す。

## 対象外
HTTPS・独自ドメイン、CI/CD、複数台・ロードバランサ、RDS のバックアップ、StudentManagement の資源。

## 進捗
- [x] イシュー(#101・#102)とブランチ(A)
- [x] プランの保存と索引
- [x] A: Terraform の変更 → `plan` → `apply`(2026-12-09。20 個の資源を作成)
- [x] B: スクリプト → デプロイ → 動作確認(12 件の表示、`dev` なしへの切り替え、削除が戻らないことを確認。`dev` なしでは、Flyway の「見つからない」エラーを避ける設定が必要で、スクリプトが自動で書くようにした)
- [x] 後始末(`destroy`。ユーザーの指示で、2026-12-09 に実施。20 個すべて削除し、残っていないことを AWS CLI で確認)
- [x] PR(#103・#104 をマージ済み)
