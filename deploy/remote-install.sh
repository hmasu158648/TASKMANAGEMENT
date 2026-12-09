#!/bin/bash
# EC2 の中で実行する。送られてきた jar と画面のファイルを、置き場に入れて、再起動する。
# 使い方(アップロードした場所で):  sudo bash remote-install.sh

set -euo pipefail

SRC="$(cd "$(dirname "$0")" && pwd)"
APP=/opt/taskapp

# 画面のファイルを入れ替える(中身だけ。置き場そのものは、残す)
rm -rf "$APP/frontend"/*
cp -r "$SRC/frontend/." "$APP/frontend/"

# バックエンドの jar を入れ替える
install -m 644 -o ec2-user -g ec2-user "$SRC/app.jar" "$APP/app.jar"
chown -R ec2-user:ec2-user "$APP"
chmod -R a+rX "$APP/frontend"

# 設定ファイルが、まだ無いときは、起動に失敗するので、先に知らせる
if [ ! -f /etc/taskapp.env ]; then
  echo "エラー: /etc/taskapp.env がありません。先に remote-setup.sh を実行してください。" >&2
  exit 1
fi

# nginx の設定を検査してから、読み込み直す。バックエンドを、再起動する
nginx -t
systemctl reload nginx
systemctl restart taskapp

echo "起動を待っています(最大 60 秒)..."
for i in $(seq 1 30); do
  if curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/api/columns | grep -q '^200$'; then
    echo "OK: バックエンドが応答しました(/api/columns = 200)"
    exit 0
  fi
  sleep 2
done

echo "エラー: 60 秒たっても応答しません。ログを確認してください: sudo journalctl -u taskapp -n 50 --no-pager" >&2
exit 1
