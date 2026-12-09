#!/bin/bash
# EC2 の中で実行する。DB の接続設定(/etc/taskapp.env)を作る。
# パスワードは、AWS の保管庫(Secrets Manager)から取り出して、ファイルに書く。
# 画面にも、ログにも、出さない。
#
# 使い方(最初の 1 回。初回は、テストデータを入れるため、最後に dev を付ける):
#   sudo bash remote-setup.sh <保管先の ARN> <DB の接続先> <DB 名> <ユーザー名> dev
# テストデータを入れ終わったあと(dev なしに切り替える。再起動は別):
#   sudo bash remote-setup.sh <保管先の ARN> <DB の接続先> <DB 名> <ユーザー名>

set -euo pipefail

if [ "$#" -lt 4 ]; then
  echo "使い方: sudo bash remote-setup.sh <ARN> <DB の接続先> <DB 名> <ユーザー名> [dev]" >&2
  exit 1
fi

SECRET_ARN="$1"
DB_HOST="$2"
DB_NAME="$3"
DB_USER_ARG="$4"
PROFILE="${5:-}"

export AWS_DEFAULT_REGION=ap-northeast-1
ENV_FILE=/etc/taskapp.env

# このファイルは、自分(root)だけが読み書きできる(権限 600)ようにしてから、書き込む
umask 077
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

# 保管庫から、パスワードを取り出して、環境変数の形式で、一時ファイルに書く(標準出力には出さない)
aws secretsmanager get-secret-value --secret-id "$SECRET_ARN" --query SecretString --output text |
  DB_HOST="$DB_HOST" DB_NAME="$DB_NAME" DB_USER_ARG="$DB_USER_ARG" PROFILE="$PROFILE" python3 -c '
import json, os, sys
secret = json.load(sys.stdin)
def q(v):
    # systemd の EnvironmentFile では、"" で囲み、\ と " だけ、\ を前に付ける
    return "\"" + v.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
lines = [
    "DB_URL=" + q("jdbc:postgresql://%s:5432/%s?sslmode=require" % (os.environ["DB_HOST"], os.environ["DB_NAME"])),
    "DB_USER=" + q(os.environ["DB_USER_ARG"]),
    "DB_PASSWORD=" + q(secret["password"]),
]
if os.environ["PROFILE"] == "dev":
    # dev プロファイル: テストデータ(db/testdata)も、Flyway が適用する。初回だけ使う
    lines.append("SPRING_PROFILES_ACTIVE=dev")
else:
    # dev なしでは、適用済みのテストデータの SQL(繰り返し型)が、読み込み先に無い。
    # Flyway は、これを「見つからない」と判断して、起動を止めるため、無視する設定を足す(コードは変えない)
    lines.append("SPRING_FLYWAY_IGNORE_MIGRATION_PATTERNS=repeatable:missing")
print("\n".join(lines))
' > "$TMP"

install -m 600 -o root -g root "$TMP" "$ENV_FILE"
echo "作成しました: $ENV_FILE(権限 600。中身は表示しません)"
if [ "$PROFILE" = "dev" ]; then
  echo "プロファイル: dev(テストデータを入れる)"
else
  echo "プロファイル: なし(テストデータは入れない)"
fi
