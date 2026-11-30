#!/usr/bin/env bash
# 在远程服务器上执行 npm run verify（或其他 npm 脚本），避免本地 CPU 被无头 Chromium 占满。
# 流程：rsync 同步工作目录 → 远程后台运行（lock 变化时先 npm ci）→ 本地轮询日志 → 拉回 .playtest/
# 远程任务在服务器后台运行，本地断网或 Ctrl+C 不会中断它；重新执行本脚本会先停掉旧任务。
# 用法：bash tools/verify-remote.sh [npm 脚本名，默认 verify] [-- 额外参数]
# 服务器没有 GPU，默认开启慢机器模式 PLAYTEST_SLOW=3（可用环境变量覆盖，设为 1 关闭）。
# 远程主机取自 ~/.ssh/config 的 Host 别名，可用 VERIFY_REMOTE_HOST / VERIFY_REMOTE_DIR 覆盖。
set -euo pipefail

HOST="${VERIFY_REMOTE_HOST:-playtest-box}"
DIR="${VERIFY_REMOTE_DIR:-/root/work/number-park}"
SCRIPT="${1:-verify}"; shift || true
ARGS="$*"
cd "$(dirname "$0")/.."

echo "▶ 同步代码到 $HOST:$DIR"
ssh "$HOST" "mkdir -p '$DIR'"
rsync -az --delete \
  --exclude=node_modules/ --exclude=dist/ --exclude=.playtest/ --exclude=.git/ \
  --exclude=.DS_Store --exclude=.chrome-profile/ --exclude='*.log' \
  --exclude=.env --exclude='.env.*' --exclude=.remote-run/ \
  ./ "$HOST:$DIR/"

echo "▶ 远程后台执行 npm run $SCRIPT $ARGS"
ssh "$HOST" "set -e; cd '$DIR'; mkdir -p .remote-run
  [ -f .remote-run/pid ] && kill -- -\$(cat .remote-run/pid) 2>/dev/null || true
  rm -rf .playtest .remote-run/exit .remote-run/log
  setsid nohup bash -c '
    export PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright
    export PLAYTEST_SLOW=${PLAYTEST_SLOW:-3}
    sha=\$(sha256sum package-lock.json)
    if [ \"\$(cat node_modules/.lock-sha 2>/dev/null)\" != \"\$sha\" ]; then
      npm ci --no-audit --no-fund && npx playwright install chromium && echo \"\$sha\" > node_modules/.lock-sha || { echo 2 > .remote-run/exit; exit; }
    fi
    npm run $SCRIPT ${ARGS:+-- $ARGS}
    echo \$? > .remote-run/exit
  ' > .remote-run/log 2>&1 < /dev/null & echo \$! > .remote-run/pid"

# 轮询远程日志（每次新建短连接，网络抖动不会卡住）
offset=0
while :; do
  sleep 5
  out=$(ssh -o ConnectTimeout=15 "$HOST" "cd '$DIR/.remote-run' && tail -c +$((offset + 1)) log; echo; echo \"@@EXIT=\$(cat exit 2>/dev/null)\"") || { echo "（连接失败，重试中）"; continue; }
  body="${out%@@EXIT=*}"; body="${body%$'\n'}"
  code="${out##*@@EXIT=}"; code="${code//[[:space:]]/}"
  if [ -n "$body" ]; then printf '%s\n' "$body"; offset=$((offset + $(printf '%s' "$body" | wc -c))); fi
  [ -n "$code" ] && break
done

echo "▶ 拉回 .playtest/"
rsync -az --delete "$HOST:$DIR/.playtest/" ./.playtest/ 2>/dev/null || echo "（远程没有生成 .playtest/）"

echo "▶ 远程 npm run $SCRIPT 退出码：$code"
exit "$code"
