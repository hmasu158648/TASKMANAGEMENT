#!/usr/bin/env node
// Claude Code の PreToolUse フック。開発サーバーを、既定のポート以外で起動するコマンドを、実行前に止める(CLAUDE.md 8 章)。
//   バックエンド 8080 / フロントエンド 5173(データベース 5432 は、docker-compose.yml で固定)
// 理由: 画面の通信(Vite の中継、CORS の許可)が、既定のポートを前提にしているため、別のポートだと動かなくなる。
// ポートが競合したときは、別のポートに逃げず、使用中のプロセスを止めてから、既定のポートで起動する(スキル start-servers を参照)。
// 違反のときは、理由を標準エラーに出して、終了コード 2 で終了する(= 実行を中止する)。
// 入力(標準入力)は、{ "tool_name": ..., "tool_input": { "command": ... } } の JSON。
'use strict';

const BACKEND_PORT = '8080';
const FRONTEND_PORT = '5173';

// 開発サーバーを動かす道具。この実行ファイルのコマンドだけを、調べる(git commit のメッセージなどは、調べない)。
const DEV_TOOLS = new Set(['gradlew', 'gradle', 'java', 'mvn', 'mvnw', 'npm', 'npx', 'pnpm', 'yarn', 'vite', 'node']);

function block(message) {
  process.stderr.write(
    `[guard-port] ${message}\n` +
      `使えるポートは、バックエンド ${BACKEND_PORT}、フロントエンド ${FRONTEND_PORT} だけです。` +
      'ポートが競合しているときは、使用中のプロセスを確認して止めてから、既定のポートで起動してください' +
      '(スキル start-servers、CLAUDE.md の 8 章を参照)。\n'
  );
  process.exit(2);
}

// heredoc(<<'EOF' ... EOF)の本文は、コマンドではないので、取り除く。
function stripHeredocs(cmd) {
  return cmd.replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n[ \t]*\2(?=\s|$)/g, '');
}

// 引用符の外にある ; | & ( ) 改行 で、コマンドを区切り、それぞれを単語に分ける(引用符は、外す)。
function splitCommands(cmd) {
  const segments = [];
  let tokens = [];
  let cur = '';
  let has = false;
  let quote = null;
  const pushTok = () => {
    if (has) tokens.push(cur);
    cur = '';
    has = false;
  };
  const pushSeg = () => {
    pushTok();
    if (tokens.length) segments.push(tokens);
    tokens = [];
  };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) {
      if (c === quote) quote = null;
      else cur += c;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      has = true;
    } else if (/[;|&()\n\r]/.test(c)) {
      pushSeg();
    } else if (/\s/.test(c)) {
      pushTok();
    } else {
      cur += c;
      has = true;
    }
  }
  pushSeg();
  return segments;
}

// 実行ファイルの名前(パスと拡張子を除く)。先頭の「VAR=値」は、飛ばす。
function executable(tokens) {
  const t = tokens.find((x) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(x));
  if (!t) return '';
  return t.replace(/\\/g, '/').split('/').pop().toLowerCase().replace(/\.(exe|cmd|bat|ps1|sh)$/, '');
}

function checkSegment(tokens) {
  const text = tokens.join(' ');

  // 環境変数でのポート指定(Bash: SERVER_PORT=9000 ./gradlew ... / PowerShell: $env:SERVER_PORT = 9000)
  const envMatches = [
    ...text.matchAll(/(?:^|\s)(SERVER_PORT|PORT)=(\S+)/g),
    ...text.matchAll(/\$env:(SERVER_PORT|PORT)\s*=?\s*(\S+)/gi),
  ];
  for (const m of envMatches) {
    const name = m[1].toUpperCase();
    const value = m[2].replace(/^=/, '');
    if (value === '$null' || value === '') continue; // 環境変数の解除は、よい
    if (name === 'SERVER_PORT' && value !== BACKEND_PORT) {
      block(`環境変数 ${m[1]}=${value} での、別のポート指定は、禁止です。`);
    }
    if (name === 'PORT' && value !== BACKEND_PORT && value !== FRONTEND_PORT) {
      block(`環境変数 PORT=${value} での、別のポート指定は、禁止です。`);
    }
  }

  // 開発サーバーを動かす道具の引数でのポート指定
  if (!DEV_TOOLS.has(executable(tokens))) return;
  for (const m of text.matchAll(/(?:--server\.port|-Dserver\.port)[= ]?(\S+)/g)) {
    if (m[1] !== BACKEND_PORT) block(`バックエンドを、ポート ${m[1]} で起動するコマンドは、禁止です。`);
  }
  for (const m of text.matchAll(/--port(?:[= ]|$)(\S*)/g)) {
    if (m[1] !== FRONTEND_PORT) {
      block(`--port ${m[1] || '(指定)'} での起動は、禁止です(フロントエンドは ${FRONTEND_PORT} 固定)。`);
    }
  }
  if (/--strictPort[= ]+false/i.test(text)) {
    block('--strictPort=false は、禁止です(ポートが使用中のとき、別のポートに移ってしまうため)。');
  }
}

function main() {
  let input;
  try {
    input = JSON.parse(require('fs').readFileSync(0, 'utf8'));
  } catch {
    return; // 読めない入力は、止めない
  }
  const command = input && input.tool_input && input.tool_input.command;
  if (typeof command !== 'string') return;
  for (const tokens of splitCommands(stripHeredocs(command))) checkSegment(tokens);
}

main();
