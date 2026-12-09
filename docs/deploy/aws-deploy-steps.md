# EC2 へのデプロイ手順(画面とバックエンドを AWS に載せる)

初心者向けの手順書です。コマンドは、**PowerShell** で実行します。`ssh` と `scp` は、鍵のパスフレーズ(合言葉)の入力が必要なため、**自分で実行**します。

## 全体の流れ
```
PC でビルド → EC2 へ送る → 設定ファイルを作る(初回は dev あり) → 起動 → ブラウザで確認 → dev なしに切り替え
```
| 用語 | 意味 |
|---|---|
| jar | バックエンド(Spring Boot)を、1 つにまとめた実行ファイル |
| dist | 画面(React)を、ブラウザ向けに変換した、ファイルの束 |
| nginx | 受付係。画面のファイルを返し、`/api` だけをバックエンドへ渡す |
| `dev` | 「おためしモード」の名前。付けて起動すると、テストデータ 12 件が入る |

## 前提
- `terraform apply` が終わり、EC2 と RDS が動いている(`infra/` で `terraform output` が値を返す)。
- 自分の IP が、`terraform.tfvars` の `my_ip_cidr` と同じ(違うと、接続できない)。
- 鍵は `~/.ssh/taskapp`。

## 1. PC でビルドする
リポジトリの直下で:
```powershell
.\deploy\build.ps1
```
`deploy/out/` に、`app.jar`、`frontend/`(画面)、`remote-*.sh` ができます(このフォルダは、Git に入れません)。

## 2. 接続情報を変数に入れる
```powershell
$ip     = terraform -chdir=infra output -raw public_ip
$dbhost = terraform -chdir=infra output -raw db_host
$arn    = terraform -chdir=infra output -raw db_secret_arn
$key    = "$HOME\.ssh\taskapp"
```
(`$arn` は、パスワードの「保管先の住所」です。パスワードそのものではありません。)

## 3. EC2 へ送る
合言葉を、そのつど聞かれます。
```powershell
ssh -i $key ec2-user@$ip "rm -rf /tmp/out"
scp -i $key -r deploy\out ec2-user@${ip}:/tmp/
```

## 4. 設定ファイルを作る(初回は `dev` あり)
パスワードは、EC2 の中で、保管庫から取り出されます。画面には出ません。
```powershell
ssh -i $key ec2-user@$ip "sudo bash /tmp/out/remote-setup.sh '$arn' '$dbhost' taskmanagement taskapp dev"
```
`プロファイル: dev(テストデータを入れる)` と出れば成功です。

## 5. 入れ替えて、起動する
```powershell
ssh -i $key ec2-user@$ip "sudo bash /tmp/out/remote-install.sh"
```
`OK: バックエンドが応答しました` と出れば成功です。失敗したときは、ログを見ます。
```powershell
ssh -i $key ec2-user@$ip "sudo journalctl -u taskapp -n 50 --no-pager"
```

## 6. ブラウザで確認する
```powershell
terraform -chdir=infra output -raw app_url
```
出た URL をブラウザで開きます(自分の IP からだけ開けます)。次を確認します。
- ボードに、**12 件のタスク**が表示される。
- タスクの追加・移動・削除ができる。

## 7. `dev` なしに切り替える(テストデータは、初回だけ)
```powershell
ssh -i $key ec2-user@$ip "sudo bash /tmp/out/remote-setup.sh '$arn' '$dbhost' taskmanagement taskapp && sudo systemctl restart taskapp"
```
(末尾の `dev` を付けないのが、切り替えです。)

### 起動に失敗したとき
適用済みのテストデータの SQL が「見つからない」という Flyway のエラーが出たら、次を実行して、もう一度、再起動します(コードは変えません)。
```powershell
ssh -i $key ec2-user@$ip "echo 'SPRING_FLYWAY_IGNORE_MIGRATION_PATTERNS=repeatable:missing' | sudo tee -a /etc/taskapp.env > /dev/null && sudo systemctl restart taskapp"
```
**注意:** この行は、手順 7 を、もう一度実行すると、消えます(設定ファイルが作り直されるため)。必要なら、再度、足します。

### 「初回だけ」になっていることの確認
1. 画面で、タスクを 1 件、削除する。
2. EC2 を再起動する: `ssh -i $key ec2-user@$ip "sudo systemctl restart taskapp"`
3. 画面を開き直す。**削除したタスクが、戻っていなければ成功**です(12 件に戻らない)。

## 画面とバックエンドを更新するとき(2 回目以降)
コードを直したら、手順 1 → 3 → 5 だけを行います。**手順 4 と 7 は、不要**です(設定ファイルは、そのまま使われます)。

## 終わったら
動かしている間は、クレジットを消費します。使い終わったら、`infra/` で `terraform destroy` で消します(消すと、DB のデータも消えます)。実行前に、必ず、ご相談ください。
