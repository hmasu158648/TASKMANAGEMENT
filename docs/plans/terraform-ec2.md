# Terraform でネットワークと EC2 を作る(段階 1)

イシュー #97

## 背景
講座 19「NW・EC2 構築」に向けた作業。段階的に進めるため、今回は EC2 まで。
RDS は段階 2、アプリのデプロイは段階 3。画面と API は、後で同じ EC2 に入れる。

## 変更内容(決定したこと)
- `infra/` に Terraform のコードを置く。
- VPC、公開サブネット、インターネットゲートウェイ、ルートテーブル、セキュリティグループ、キーペア、EC2(t3.micro、Amazon Linux 2023、8GB)。
- 接続は SSH(鍵ファイル)。入口は、自分の IP からの 22 番(SSH)と 80 番(HTTP)だけ。Spring Boot の 8080 番は開けず、段階 3 で nginx が `/api` を中継する。
- 講座の環境に合わせ、起動時の命令(`user_data`)で、Java 25、Node.js 22 系と npm、nginx を入れる(2026-12-07 に追加。PC と技術選定の Node.js は 26 系)。
- RDS、固定 IP、S3、CloudFront、ロードバランサー、NAT ゲートウェイは使わない。

## 確認方法
1. `terraform fmt`、`init`、`validate`
2. 利用者が、鍵を作る(`ssh-keygen -t ed25519 -f $HOME\.ssh\taskapp`)。
3. 利用者が、`infra/terraform.tfvars` に自分の IP を書く(見本: `terraform.tfvars.example`)。
4. `terraform plan` を確認し、了承を得てから `apply`
5. SSH で接続し、OS と各ソフトの版を確認。ブラウザで nginx の初期ページを確認
6. 了承を得てから `terraform destroy`。インスタンスとディスクが残っていないことを確認

## 対象外
- 解説ガイド(`docs/deploy/aws-deploy-guide.md`。のちに削除し、[インフラ構成](../deploy/infrastructure.md)に置き換えた)の修正。講座の構成との食い違いは、別のイシューで直す。

## 進捗
- [x] イシューとブランチ
- [x] コード作成
- [x] `plan` / `apply` / 確認 / `destroy`(2026-12-07。Java 25.0.5.1、Node.js 22.23.5、npm 10.9.9、nginx 1.30.8。11 個すべて削除した)
- [x] PR(マージ待ち)
