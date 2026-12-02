#!/bin/bash
# 数感乐园 · 家长双击即玩（§2.5）
# 1. 需要时先做正常构建（不是试玩测试用的构建）
# 2. 在 5178 端口启动本地服务（已经在跑就直接用）
# 3. 用 kiosk 全屏打开 Chrome，等它退出（家长按 Cmd+Q）
# 4. 关掉第 2 步自己启动的服务
set -u

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=5178
URL="http://localhost:$PORT"
STAMP="$PROJECT_DIR/dist/.launcher-build"
LOG="$PROJECT_DIR/.launcher.log"

# 双击运行时 PATH 很短，补上常见的 Node 安装位置
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.volta/bin:$PATH"
if [ -s "$HOME/.nvm/nvm.sh" ] && ! command -v node >/dev/null 2>&1; then . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1; fi

fail() {
  echo
  echo "❌ $1"
  echo "（详细日志：${LOG}）"
  echo
  read -r -p "按回车键关闭这个窗口……" _
  exit 1
}

cd "$PROJECT_DIR" || fail "找不到游戏目录：${PROJECT_DIR}"
command -v node >/dev/null 2>&1 || fail "没有找到 Node.js。请先安装 Node.js 20 或更高版本（https://nodejs.org/）。"
[ -d node_modules ] || { echo "第一次运行，正在安装依赖……"; npm ci >"$LOG" 2>&1 || fail "安装依赖失败。"; }

# ── 1. 正常构建 ─────────────────────────────────────────────────────────────
# dist/.launcher-build 只由这个脚本写。试玩测试（VITE_PLAYTEST=true）构建时会清空 dist/，标记也跟着没了，所以会重新构建。
needs_build=0
if [ ! -f "$STAMP" ]; then
  needs_build=1
elif [ -n "$(find src public index.html vite.config.ts package.json package-lock.json -newer "$STAMP" ! -name .DS_Store -print -quit 2>/dev/null)" ]; then
  needs_build=1
fi
if [ "$needs_build" = 1 ]; then
  echo "正在准备游戏（第一次或者游戏有更新时需要 1~2 分钟）……"
  env -u VITE_PLAYTEST npm run build >"$LOG" 2>&1 || fail "构建失败。"
  date '+%Y-%m-%d %H:%M:%S' >"$STAMP"
fi

# ── 2. 本地服务 ─────────────────────────────────────────────────────────────
# --noproxy：家长电脑可能开着代理（比如 Clash），访问本机不能走代理
is_ours() { curl -s --noproxy '*' --max-time 2 "$URL/" 2>/dev/null | grep -q "<title>数感乐园</title>"; }
port_busy() { lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; }

SERVER_PID=""
if is_ours; then
  echo "游戏服务已经在运行，直接打开。"
elif port_busy; then
  fail "端口 ${PORT} 被别的程序占用了，请先关掉它再试。"
else
  node node_modules/vite/bin/vite.js preview --port "$PORT" --strictPort >>"$LOG" 2>&1 &
  SERVER_PID=$!
  for _ in $(seq 1 60); do
    is_ours && break
    kill -0 "$SERVER_PID" 2>/dev/null || fail "游戏服务没有启动成功。"
    sleep 0.5
  done
  is_ours || { kill "$SERVER_PID" 2>/dev/null; fail "游戏服务 30 秒内没有准备好。"; }
fi

cleanup() {
  if [ -n "$SERVER_PID" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null
    wait "$SERVER_PID" 2>/dev/null
  fi
}
trap cleanup EXIT INT TERM HUP

# ── 3. kiosk 全屏打开 Chrome，等它退出 ───────────────────────────────────────
echo "正在打开数感乐园……（家长按 Cmd+Q 退出）"
if [ "${NUMBER_PARK_DRY_RUN:-0}" = 1 ]; then
  # 自动测试用：不真的打开 Chrome，只等几秒
  sleep "${NUMBER_PARK_DRY_RUN_SECONDS:-3}"
else
  [ -d "/Applications/Google Chrome.app" ] || [ -d "$HOME/Applications/Google Chrome.app" ] || fail "没有找到 Google Chrome，请先安装。"
  # 独立的 --user-data-dir：Chrome 已经开着时 kiosk 也能生效，进度也始终存在这里
  open -W -na "Google Chrome" --args \
    --kiosk \
    --user-data-dir="$PROJECT_DIR/.chrome-profile" \
    --no-first-run --no-default-browser-check \
    --autoplay-policy=no-user-gesture-required \
    "$URL" || fail "打开 Chrome 失败。"
fi

# ── 4. 退出：trap 里关掉自己启动的服务 ─────────────────────────────────────
echo "游戏已关闭。"
exit 0
