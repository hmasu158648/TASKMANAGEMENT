# デモ動画(GIF)の録画の手順

[README](../README.md) に載せている `docs/images/demo.gif` を、録画し直すための手順です。画面の見た目や操作を変えたときに使います。

## 仕組み

| ファイル | 役割 |
|---|---|
| `frontend/demo/record-demo.mjs` | Playwright(ブラウザを自動で操作する道具)で、画面を操作し、変化した画面を `frontend/demo/out/` に保存する。操作の順番と、字幕も、ここに書いてある |
| `frontend/demo/make-gif.py` | 保存した画面を、1 つの GIF にまとめる |

録画には、**専用のデータベース `taskmanagement_demo`** を使います。動画は公開されるため、普段のタスクを写さず、変更もしないようにするためです。
タスクが、テストデータ 12 件と一致しないときは、スクリプトは、何も変更せずに止まります。

## 必要なもの
- [README の「手元で動かす」](../README.md#手元で動かす)にある環境
- Python 3 と Pillow(画像を扱うライブラリ。`pip install pillow`)
- Playwright 用のブラウザ。初回だけ、`frontend` フォルダで `npx playwright install chromium` を実行する

## 手順(Windows の PowerShell)

ポートは、普段と同じ(5432・8080・5173)です。**普段のバックエンドは、先に止めてください。**

1. リポジトリの直下で、データベースを起動し、録画専用のデータベースを作る(2 行目は、録画専用のデータベースが、まだないときだけ)。

   ```powershell
   docker compose up -d --wait
   docker exec taskmanagement-db createdb -U postgres taskmanagement_demo
   ```

2. バックエンドを、録画専用のデータベースにつないで起動する。

   ```powershell
   cd backend
   $env:DB_URL = "jdbc:postgresql://localhost:5432/taskmanagement_demo"
   ./gradlew bootRun --args='--spring.profiles.active=dev'
   ```

3. 別のターミナルで、フロントエンドを起動する。

   ```powershell
   cd frontend
   npm run dev
   ```

4. さらに別のターミナルで、録画して、GIF にする(約 1 分半)。

   ```powershell
   cd frontend
   npm run demo:record
   python demo/make-gif.py
   ```

5. `docs/images/demo.gif` を開いて、内容を確認する。
6. 手順 2 のバックエンドを `Ctrl + C` で止め、**そのターミナルを閉じる**(接続先の指定 `DB_URL` を、残さないため)。普段の手順で起動すると、普段のデータに戻る。

## うまくいかないとき
- **「録画専用のデータと一致しない」と出て止まる**: 普段のデータベースにつながっているか、前の録画が途中で止まって、録画用のタスクが残っている。手順 2 の `DB_URL` を確認する。残っているときは、画面で、「デモ動画を README に載せる」を削除する。
- **期限の表示が古い**: テストデータの期限は、最初に入れた日を基準にした日付。日がたったら、バックエンドを止め、録画専用のデータベースを `docker exec taskmanagement-db dropdb -U postgres taskmanagement_demo` で消して、手順 1 からやり直す(**名前の最後の `_demo` を、必ず確認する**。付けないと、普段のデータが消える)。
