---
name: start-servers
description: このプロジェクト(タスク管理アプリ)の開発サーバー(データベース 5432・バックエンド 8080・フロントエンド 5173)を起動・再起動・確認する手順。「サーバーを起動して」「動作確認したい」「画面を見たい」「bootRun / npm run dev を実行して」と言われたとき、curl や画面で API の動作を確かめる前、「Port 5173 is already in use」「Port 8080 was already in use」「Address already in use」「EADDRINUSE」などのポート競合が出たとき、「別のポートで起動して」と頼まれたときは、必ず、このスキルを使う。ポートは固定で、別のポートでは起動せず、使用中のプロセスを確認して止めてから、既定のポートで起動する。
---

# 開発サーバーの起動(ポートは固定)

## 固定するポート(変更しない)
| 対象 | ポート | 起動の方法 |
|---|---|---|
| データベース(PostgreSQL) | **5432** | `docker compose up -d`(リポジトリ直下) |
| バックエンド(Spring Boot) | **8080** | `cd backend` → `./gradlew bootRun --args='--spring.profiles.active=dev'` |
| フロントエンド(Vite) | **5173** | **PowerShell** で `cd frontend` → `npm run dev` |

**別のポートで起動しない。** 画面の通信(Vite の中継は 8080、バックエンドの CORS の許可は 5173)が、この番号を前提にしている。別のポートで起動すると、画面から API につながらなくなり、原因が見つけにくい不具合になる。
ユーザーが「別のポートで」と頼んでも、同じ理由で断り、代わりに、競合の相手を止める手順(下の 2・3)を提案する。`--server.port=…`、`SERVER_PORT=…`、`--port …`、`--strictPort=false` は、使わない(フック `.claude/hooks/guard-port.js` が、実行前に止める)。

## 手順
起動の順番は、**データベース → バックエンド → フロントエンド**(バックエンドは、起動時にデータベースへ接続するため)。

1. **起動の前に、3 つのポートの使用状況を調べる**(読み取りだけ。PowerShell)。「すでに動いているかもしれない」ので、起動を試す前に、必ず調べる。
   ```powershell
   foreach ($p in 8080,5173,5432) { $c = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"; "port $p : PID $($c.OwningProcess) / $($proc.Name) / $($proc.CommandLine)" } else { "port $p : 空き" } }
   ```
2. **使用中のポートは、相手を見て判断する。** 相手の見分けは、コマンドラインの内容で行う(プロセス名だけでは、足りない)。
   | 相手 | 対応 | 理由 |
   |---|---|---|
   | **このプロジェクトのサーバー**(8080: `java.exe` のコマンドラインに `taskmanagement`。5173: `node.exe` のコマンドラインに、このリポジトリの `frontend` と `vite`) | 下の「起動し直しが必要か」で判断する。必要なら、止めて、起動し直す | 古いコードのまま動いていると、確認の結果が、実際のコードと食い違う |
   | 5432 を使う `wslrelay.exe` や `com.docker.backend.exe`(Docker のデータベース) | **止めない。** `docker compose ps` が `healthy` なら、そのまま使う | 止めると、データベースが使えなくなり、バックエンドも動かなくなる |
   | **このプロジェクトと関係のないプロセス**(コマンドラインに、別のフォルダ・別のアプリがある) | **確認なしで、必ず止める**(「止めてよいか」は、尋ねない)。下の手順 3 で、止める相手を伝えて、止めてもらう | このプロジェクトの固定ポートは、他のソフトに譲らない(ユーザーの方針)。別のポートへ逃げると、画面の通信が壊れる |
   - **起動し直しが必要か**: バックエンドは、コードを変えたら、起動し直す(自動では、読み込み直さない)。フロントエンドは、`src/` の変更なら、Vite が自動で反映するので、起動し直し不要。`vite.config.ts` や `package.json` を変えたときだけ、起動し直す。変更がなければ、そのまま使い、「起動し直し不要」と伝える。
3. **止める。** 止めるコマンド(`Stop-Process`、`taskkill`、`kill`)は、`settings.json` の拒否リスト(`deny`)にあり、私は実行できない。拒否されたら、`wmic`、`cmd /c taskkill`、`Get-Process | Stop-Process`、`Stop-Service` など、**別の手段で回避しない**(CLAUDE.md の 3 章。回避すると、拒否リストを置いた意味がなくなる)。ユーザーに、次のように伝えて、止めてもらう。
   ```
   ポート <番号> を、<名前>(PID <番号>)が使っています。<このプロジェクトのサーバーです / このプロジェクトとは関係のないソフトです>。
   このポートは、このプロジェクトで固定しているため、止める必要があります。私は、止めるコマンドを実行できないので、止めてください。
   - そのサーバーを起動したターミナルで Ctrl + C を押す
   - 見つからなければ、PowerShell で  Stop-Process -Id <PID>
   止めたら、お知らせください。既定のポート <番号> で、起動し直します。
   ```
   ユーザーが、拒否リストの変更(許可)を指示したときだけ、私が止めてよい。
4. **既定のポートで起動する。** バックエンドは、`run_in_background` で起動し、フロントエンドは、PowerShell で起動する。
5. **起動を確認する。**
   - バックエンド: ログに `Tomcat started on port 8080` と出ること。`curl http://localhost:8080/api/columns` が 200 を返すこと。
   - フロントエンド: 出力に `Local: http://localhost:5173/` と出ること(`Port 5173 is already in use` と出たら、手順 1 に戻る。Vite は `strictPort: true` により、別のポートに移らない)。
   - **別のポート番号が出ていたら、失敗**とみなし、そのまま使わず、手順 1 に戻る。

## 補足
- **アプリの 3 つのサーバー以外でも、ポートを使うプログラム**(例: `skill-creator` の結果表示画面は、3117 番を使う)は、起動する前に、使うポート番号をユーザーに伝えて、確認を取る。固定ポート(5432・8080・5173)とは、別のポートで動かす道具なので、アプリには影響しないが、ユーザーが、予期しないポートが開くことに、驚かないようにするため。
- Git Bash では、Vitest(テスト)が動かないため、`npm` の実行は、PowerShell で行う(`docs/requirements/tech-stack.md` の 2.4)。
- `./gradlew bootRun` は、サーバーを動かし続けるタスクのため、`80% EXECUTING` のまま、終わらない。これは、正常。
- このスキルが、ルールの**正本**。CLAUDE.md の 8 章は、要点とこのスキルへの案内だけ。
- 設定でも、固定している: `frontend/vite.config.ts`(`port: 5173`、`strictPort: true`)、`backend/src/main/resources/application.yml`(`server.port: 8080`)。
