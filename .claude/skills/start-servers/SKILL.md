---
name: start-servers
description: このプロジェクトの開発サーバー(データベース・バックエンド・フロントエンド)を起動する手順。動作確認のためにサーバーを起動するとき、ポートが競合しているとき、「サーバーを起動して」と頼まれたときに使う。別のポートで起動せず、使用中のプロセスを止めて、既定のポートで起動する。
---

# 開発サーバーの起動(ポートは固定)

## 固定するポート(変更しない)
| 対象 | ポート | 起動の方法 |
|---|---|---|
| データベース(PostgreSQL) | **5432** | `docker compose up -d`(リポジトリ直下) |
| バックエンド(Spring Boot) | **8080** | `cd backend` → `./gradlew bootRun --args='--spring.profiles.active=dev'` |
| フロントエンド(Vite) | **5173** | **PowerShell** で `cd frontend` → `npm run dev` |

**別のポートで起動しない。** 画面の通信(Vite の中継は 8080、バックエンドの CORS の許可は 5173)が、この番号を前提にしているため、別のポートだと、動かなくなる。
`--server.port=…`、`SERVER_PORT=…`、`--port …`、`--strictPort=false` などは、使わない(フック `.claude/hooks/guard-port.js` が、実行前に止める)。

## 手順
1. **起動の前に、3 つのポートの使用状況を調べる**(読み取りだけ。PowerShell)。
   ```powershell
   foreach ($p in 8080,5173,5432) { $c = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"; "port $p : PID $($c.OwningProcess) / $($proc.Name) / $($proc.CommandLine)" } else { "port $p : 空き" } }
   ```
2. **使用中のポートは、相手を見て判断する。**
   | 相手 | 対応 |
   |---|---|
   | すでに動いている、**このプロジェクトのサーバー**(8080: `java.exe` で、起動中の `taskmanagement`。5173: `node.exe` で、`frontend` の `vite`) | 最新のコードで動かす必要があるなら、**止めて、起動し直す**。コードが変わっていなければ、そのまま使ってよい(「起動し直し不要」と、ユーザーに伝える) |
   | 5432 を使う `wslrelay.exe` や `com.docker.backend.exe`(Docker のデータベース) | **止めない。** 正常な状態(`docker compose ps` が `healthy` なら、そのまま使う) |
   | **このプロジェクトと関係のない、別のプロセス** | 止める前に、プロセス名と PID を、ユーザーに伝えて、確認する |
3. **止める。** 止めるコマンド(`Stop-Process`、`taskkill`、`kill`)は、`settings.json` の拒否リスト(`deny`)にあり、私は実行できない(CLAUDE.md の 3 章により、回避しない)。ユーザーに、次を伝えて、止めてもらう。
   - 止めるプロセスの、**ポート、PID、名前**。
   - 止める方法: そのサーバーを起動したターミナルで `Ctrl + C`。見つからなければ、PowerShell で `Stop-Process -Id <PID>`。
   - ユーザーが、`deny` の変更(許可)を指示したときだけ、私が止めてよい。
4. **既定のポートで起動する。** バックエンドは、`run_in_background` で起動し、フロントエンドは、PowerShell で起動する。
5. **起動を確認する。**
   - バックエンド: ログに `Tomcat started on port 8080` と出ること。`curl http://localhost:8080/api/columns` が 200 を返すこと。
   - フロントエンド: 出力に `Local: http://localhost:5173/` と出ること(`Port 5173 is already in use` と出たら、手順 2 に戻る。Vite は `strictPort: true` により、別のポートに移らない)。
   - 確認で、**別のポート番号が出ていたら、失敗**とみなす(そのまま使わない)。

## 補足
- Git Bash では、Vitest(テスト)が動かないため、`npm` の実行は、PowerShell で行う(`docs/requirements/tech-stack.md` の 2.4)。
- `./gradlew bootRun` は、サーバーを動かし続けるタスクのため、`80% EXECUTING` のまま、終わらない。これは、正常。
- このスキルが、ルールの**正本**。CLAUDE.md の 8 章は、要点とこのスキルへの案内だけ。
- 設定でも、固定している: `frontend/vite.config.ts`(`port: 5173`、`strictPort: true`)、`backend/src/main/resources/application.yml`(`server.port: 8080`)。
- 別のポートを指定するコマンドは、フック `.claude/hooks/guard-port.js` が、実行前に止める。
