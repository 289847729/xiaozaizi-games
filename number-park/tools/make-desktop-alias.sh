#!/bin/bash
# 在桌面放一个指向“启动数感乐园.command”的替身（§2.5）。已经有了就先删掉旧的再建。
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="$DIR/启动数感乐园.command"
NAME="数感乐园"
rm -f "$HOME/Desktop/$NAME"
osascript -e "tell application \"Finder\" to set a to make alias file to (POSIX file \"$TARGET\") at (path to desktop folder)" \
          -e "tell application \"Finder\" to set name of a to \"$NAME\"" >/dev/null
echo "已在桌面创建替身：$NAME → $TARGET"
