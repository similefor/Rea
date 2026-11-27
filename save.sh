#!/bin/bash
# 전체 변경분을 현재 브랜치에 커밋·푸시
set -e
cd "$(dirname "$0")"
git add -A
git diff --cached --quiet && { echo "바뀐 것 없음"; exit 0; }
git commit -m "${1:-저장 $(date '+%Y-%m-%d %H:%M')}"
git push -u origin "$(git branch --show-current)"
