#!/usr/bin/env bash
# 완료 전 검증: 타입체크 → 린트 → 테스트. 하나라도 실패하면 즉시 종료한다.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "▶ typecheck";  npx tsc --noEmit
echo "▶ lint";       npx expo lint
echo "▶ test";       npx jest --ci
echo "✔ verify 통과"
