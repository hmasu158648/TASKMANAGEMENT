#!/usr/bin/env node
// Claude Code の PreToolUse フック。プロセスを止めるコマンドを、安全な範囲だけに制限する(CLAUDE.md 8 章)。
//
// 止めてよいのは、次の条件を「すべて」満たすときだけ:
//   1. PID を、数字で直接指定している(Stop-Process -Id <PID> / taskkill /PID <PID> / kill <PID>)
//   2. その PID が、このプロジェクトのサーバーのポート(5173・8080)で、待ち受けている(実行の直前に netstat で確認)
//   3. その PID が、5432(Docker のデータベース)でも待ち受けていない
// 名前指定(-Name、/IM)、pkill、killall、wmic、入れ子の実行(powershell -Command "..." など)は、すべて止める。
// 確認できないとき(netstat が失敗したときなど)も、止める(安全側に倒す)。
//
// 違反のときは、理由を標準エラーに出して、終了コード 2 で終了する(= 実行を中止する)。
// 入力(標準入力)は、{ "tool_name": ..., "tool_input": { "command": ... } } の JSON。
// 注意: これは、Claude Code のツール呼び出しへの歯止めで、あなた自身が、ターミナルで行う操作には、効かない。
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');

const STOPPABLE_PORTS = new Set([5173, 8080]);
const PROTECTED_PORTS = new Set([5432]);

function block(message) {
  process.stderr.write(
    `[guard-stop] ${message}\n` +
      '止めてよいのは、ポート 5173・8080 を使っているプロセスだけで、PID を数字で指定したときだけです' +
      '(例: Stop-Process -Id 1234)。5432(Docker のデータベース)と、それ以外は、止められません。' +
      '別の手段で回避せず、ユーザーに伝えてください(CLAUDE.md の 8 章を参照)。\n'
  );
  process.exit(2);
}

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

function executable(tokens) {
  const t = tokens.find((x) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(x));
  if (!t) return { name: '', index: -1 };
  const name = t.replace(/\\/g, '/').split('/').pop().toLowerCase().replace(/\.(exe|cmd|bat|ps1|sh)$/, '');
  return { name, index: tokens.indexOf(t) };
}

// 待ち受け中(LISTENING)の、ポート → PID の一覧。テストでは、環境変数 GUARD_STOP_NETSTAT_FILE で、固定の内容を使える。
function listeningPids() {
  let text;
  try {
    text = process.env.GUARD_STOP_NETSTAT_FILE
      ? fs.readFileSync(process.env.GUARD_STOP_NETSTAT_FILE, 'utf8')
      : execFileSync('netstat', ['-ano'], { encoding: 'utf8', timeout: 10000 }); // -p TCP だと IPv4 だけ。Vite は IPv6([::1])で待ち受けるため、付けない
  } catch {
    block('待ち受け中のポートを確認できなかったため、止められません(netstat が失敗)。');
  }
  const byPid = new Map(); // PID → ポートの集合
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)/i);
    if (!m) continue;
    const port = Number(m[1]);
    const pid = Number(m[2]);
    if (!byPid.has(pid)) byPid.set(pid, new Set());
    byPid.get(pid).add(port);
  }
  return byPid;
}

function checkPids(pids) {
  if (pids.length === 0) block('止める PID が、指定されていません(名前や、式での指定は、禁止です)。');
  const byPid = listeningPids();
  for (const pid of pids) {
    const ports = byPid.get(pid);
    if (!ports) block(`PID ${pid} は、どのポートでも、待ち受けていません。止められません。`);
    for (const p of ports) {
      if (PROTECTED_PORTS.has(p)) block(`PID ${pid} は、ポート ${p}(Docker のデータベース)を使っています。止められません。`);
    }
    if (![...ports].some((p) => STOPPABLE_PORTS.has(p))) {
      block(`PID ${pid} は、ポート 5173・8080 を使っていません(使用中: ${[...ports].join(', ')})。止められません。`);
    }
  }
}

const parseList = (s) => (/^\d+(,\d+)*$/.test(s) ? s.split(',').map(Number) : null);

// Stop-Process / spps / kill(PowerShell のエイリアスと、bash の kill)
function checkStopProcess(args) {
  const pids = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i];
    const low = t.toLowerCase();
    if (low === '-id' || low.startsWith('-id:')) {
      const v = low === '-id' ? args[++i] : t.slice(4);
      const list = v && parseList(v);
      if (!list) block(`-Id の値が、数字ではありません: ${v}`);
      pids.push(...list);
    } else if (parseList(t)) {
      pids.push(...parseList(t));
    } else if (['-force', '-passthru', '-verbose', '-9', '-kill', '-term', '-15'].includes(low) || /^-confirm(:\$?(true|false))?$/i.test(t)) {
      // 付けてよい、補助の指定
    } else if (low === '-erroraction' || low === '-s' || low === '-n') {
      i++; // 値を飛ばす
    } else {
      block(`許可されていない指定です: ${t}`);
    }
  }
  checkPids(pids);
}

// taskkill: /PID <n> と /F だけ
function checkTaskkill(args) {
  const pids = [];
  for (let i = 0; i < args.length; i++) {
    const low = args[i].toLowerCase();
    if (low === '/pid' || low === '-pid') {
      const list = parseList(args[++i] || '');
      if (!list) block('/PID の値が、数字ではありません。');
      pids.push(...list);
    } else if (low === '/f' || low === '-f') {
      // 強制終了の指定
    } else {
      block(`taskkill で許可されていない指定です: ${args[i]}(/IM や /T は、禁止)`);
    }
  }
  checkPids(pids);
}

function checkSegment(tokens) {
  const { name, index } = executable(tokens);
  if (!name) return;
  const args = tokens.slice(index + 1);
  const text = tokens.join(' ');

  if (['pkill', 'killall', 'wmic', 'tskill', 'pskill', 'stop-service'].includes(name)) {
    block(`${name} は、使えません(名前や条件で、まとめて止めてしまうため)。`);
  }
  if (name === 'stop-process' || name === 'spps' || name === 'kill') return checkStopProcess(args);
  if (name === 'taskkill') return checkTaskkill(args);

  // 入れ子・別の言語からの停止は、禁止
  if (['powershell', 'pwsh', 'cmd', 'bash', 'sh', 'wsl', 'node', 'python', 'python3', 'py'].includes(name)) {
    if (/(stop-process|taskkill|tskill|pkill|killall|wmic|stop-service|\bkill\b|process\.kill|os\.kill)/i.test(text)) {
      block(`${name} の中から、プロセスを止めることは、禁止です(直接、Stop-Process -Id <PID> と書いてください)。`);
    }
  }
}

function main() {
  let input;
  try {
    input = JSON.parse(fs.readFileSync(0, 'utf8'));
  } catch {
    return; // 読めない入力は、止めない
  }
  const command = input && input.tool_input && input.tool_input.command;
  if (typeof command !== 'string') return;
  for (const tokens of splitCommands(stripHeredocs(command))) checkSegment(tokens);
}

main();
