terraform {
  required_version = ">= 1.17"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "ap-northeast-1" # 東京

  # 作る資源すべてに付ける目印(消し忘れを探しやすくする)
  default_tags {
    tags = {
      Project = "taskapp"
    }
  }
}

# ---- ネットワーク ----

# VPC: 自分専用のネットワーク
resource "aws_vpc" "main" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = "taskapp-vpc" }
}

# 公開サブネット: VPC の中の、インターネットに出られる区画
resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.1.0/24"
  availability_zone       = "ap-northeast-1a"
  map_public_ip_on_launch = true

  tags = { Name = "taskapp-public" }
}

# インターネットゲートウェイ: インターネットへの出入口
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id

  tags = { Name = "taskapp-igw" }
}

# ルートテーブル: VPC の外への通信は、出入口に向ける
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = { Name = "taskapp-public-rt" }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# ---- 通信の門番(セキュリティグループ) ----

resource "aws_security_group" "app" {
  name        = "taskapp-sg"
  description = "SSH and HTTP from my IP only"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "taskapp-sg" }
}

# 入口: 自分の IP からの SSH(22 番)だけ
resource "aws_vpc_security_group_ingress_rule" "ssh" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = var.my_ip_cidr
  from_port         = 22
  to_port           = 22
  ip_protocol       = "tcp"
}

# 入口: 自分の IP からの HTTP(80 番)だけ。画面と API は、nginx がこの番号で受ける
resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = var.my_ip_cidr
  from_port         = 80
  to_port           = 80
  ip_protocol       = "tcp"
}

# 出口: すべて許可(ソフトの更新などのため)
resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

# ---- EC2 に付ける権限(IAM ロール) ----

# EC2 が「この DB のパスワード 1 件だけ」を、保管庫(Secrets Manager)から読めるようにする。
# パスワードは、EC2 の中で取り出す。自分の PC・チャット・コードを通らない。
resource "aws_iam_role" "app" {
  name = "taskapp-ec2-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "read_db_secret" {
  name = "taskapp-read-db-secret"
  role = aws_iam_role.app.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "secretsmanager:GetSecretValue"
      Resource = aws_db_instance.app.master_user_secret[0].secret_arn
    }]
  })
}

resource "aws_iam_instance_profile" "app" {
  name = "taskapp-ec2-profile"
  role = aws_iam_role.app.name
}

# ---- サーバー(EC2) ----

# 最新の Amazon Linux 2023 のイメージ番号を調べる
data "aws_ssm_parameter" "al2023" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

# SSH の公開鍵を AWS に登録する(秘密鍵は、PC から出さない)
resource "aws_key_pair" "app" {
  key_name   = "taskapp-key"
  public_key = file(pathexpand(var.public_key_path))
}

resource "aws_instance" "app" {
  ami                    = data.aws_ssm_parameter.al2023.insecure_value
  instance_type          = "t3.micro"
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.app.id]
  key_name               = aws_key_pair.app.key_name
  iam_instance_profile   = aws_iam_instance_profile.app.name

  # 初回の起動時に、自動で実行する命令(cloud-init が実行する)
  user_data = <<-EOT
    #!/bin/bash
    set -euxo pipefail
    dnf install -y java-25-amazon-corretto-devel nodejs22 nodejs22-npm nginx postgresql17

    # アプリの置き場(jar と、画面のファイルを、ここに送る)
    install -d -o ec2-user -g ec2-user -m 755 /opt/taskapp /opt/taskapp/frontend

    # nginx: 画面は静的ファイルとして返し、/api/ だけバックエンド(8080)へ中継する
    cat > /etc/nginx/conf.d/taskapp.conf <<'NGINX'
    server {
        listen 80 default_server;
        server_name _;

        root /opt/taskapp/frontend;
        index index.html;

        location /api/ {
            proxy_pass http://127.0.0.1:8080;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }

        location / {
            try_files $uri /index.html;
        }
    }
    NGINX

    # バックエンドの起動設定(systemd)。設定値は /etc/taskapp.env から読む(パスワードもここ。コードには書かない)。
    # jar が届くまでは起動しない(ConditionPathExists)。
    cat > /etc/systemd/system/taskapp.service <<'UNIT'
    [Unit]
    Description=Task management backend
    After=network-online.target
    ConditionPathExists=/opt/taskapp/app.jar

    [Service]
    User=ec2-user
    EnvironmentFile=-/etc/taskapp.env
    ExecStart=/usr/bin/java -Xmx400m -jar /opt/taskapp/app.jar
    Restart=on-failure
    RestartSec=5

    [Install]
    WantedBy=multi-user.target
    UNIT

    systemctl daemon-reload
    systemctl enable taskapp
    nginx -t
    systemctl enable --now nginx
  EOT

  # user_data を変えたら、サーバーを作り直す(命令は初回の起動時にしか動かないため)
  user_data_replace_on_change = true

  # サーバー内の情報取得に、安全な方式(IMDSv2)を必須にする
  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_size = 8
    volume_type = "gp3"
    encrypted   = true
  }

  tags = { Name = "taskapp-ec2" }

  depends_on = [aws_route_table_association.public]
}

# ---- データベース(RDS) ----

# 非公開サブネット: インターネットへの経路がない区画。RDS は、2 つの区画(場所)が必須
resource "aws_subnet" "private" {
  for_each = {
    "ap-northeast-1a" = "10.0.11.0/24"
    "ap-northeast-1c" = "10.0.12.0/24"
  }

  vpc_id            = aws_vpc.main.id
  availability_zone = each.key
  cidr_block        = each.value

  tags = { Name = "taskapp-private-${each.key}" }
}

resource "aws_db_subnet_group" "main" {
  name       = "taskapp-db-subnets"
  subnet_ids = [for s in aws_subnet.private : s.id]
}

resource "aws_security_group" "db" {
  name        = "taskapp-db-sg"
  description = "PostgreSQL from app server only"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "taskapp-db-sg" }
}

# 入口: EC2 のセキュリティグループからの 5432 番だけ(IP は指定しない)
resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.app.id
  from_port                    = 5432
  to_port                      = 5432
  ip_protocol                  = "tcp"
}

resource "aws_db_instance" "app" {
  identifier        = "taskapp-db"
  engine            = "postgres"
  engine_version    = "17" # 手元の Docker と同じ系統
  instance_class    = "db.t4g.micro"
  allocated_storage = 20
  storage_type      = "gp3"
  storage_encrypted = true

  db_name  = "taskmanagement"
  username = "taskapp"
  # パスワードは、AWS の保管庫(Secrets Manager)が自動で作る。コードに書かない
  manage_master_user_password = true

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]
  publicly_accessible    = false
  multi_az               = false

  # 学習用の設定: バックアップを残さず、すぐ削除できる(削除すると、データも消える)
  backup_retention_period = 0
  skip_final_snapshot     = true
  deletion_protection     = false

  tags = { Name = "taskapp-db" }
}
