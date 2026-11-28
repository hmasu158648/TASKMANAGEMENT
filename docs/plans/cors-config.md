# プラン: バックエンドの最小限の CORS 設定

| 項目 | 内容 |
|---|---|
| イシュー | #18 |
| PR | #19(マージ済み) |
| 状態 | 完了(2026-11-28) |

## 背景
画面(React。開発時は localhost:5173)から、API(localhost:8080)を呼ぶ。ブラウザは、別のオリジンへの通信を、サーバーが許可していないと止める(CORS)。
[フロントエンドの計画](frontend-board.md)では、Vite の中継(proxy)を使い、CORS は不要としていた。ユーザーの依頼で、**中継に加えて、最小限の CORS も入れる**ことにした。中継を使わず、直接呼ぶ場合や、将来の公開に備えるため。

## 変更内容
1. `backend/src/main/java/com/example/taskmanagement/config/CorsConfig.java`(新規): `/api/**` に、CORS を設定する。
   - 許可するオリジン: `app.cors.allowed-origins`(既定 `http://localhost:5173`。カンマ区切りで複数)。
   - 許可するメソッド: `GET` と `OPTIONS`(事前確認)だけ。**登録・更新・削除の API を作るときに、広げる。**
   - 認証情報(Cookie など)は、許可しない。
2. `application.yml`: `app.cors.allowed-origins: ${CORS_ALLOWED_ORIGINS:http://localhost:5173}`。
3. テスト `CorsConfigTest`(4 件): 許可したオリジンの GET は通る/許可していないオリジンは 403/事前確認で GET は許可/DELETE は許可されない。
4. 文書: `docs/requirements/tech-stack.md` の 2.3(開発のときの通信)を更新した。

## 確認方法
- `cd backend && ./gradlew cleanTest test`(全 17 件が成功)。
- サーバー起動後: `curl -i -H "Origin: http://localhost:5173" http://localhost:8080/api/tasks` で、`Access-Control-Allow-Origin: http://localhost:5173` が返る。許可していないオリジンでは、403。

## 対象外
- 認証・認可(別の話)。
- 許可メソッドの拡大(登録・更新・削除の API を作るときに行う)。

## 進捗
- 実装・自動テスト: 完了。
- PR のマージ: 完了(#19)。
- 実際のサーバーでの確認(`curl -H "Origin: ..."`)は、未実施(サーバーの再起動が必要)。自動テストでは、確認済み。
