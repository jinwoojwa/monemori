#!/usr/bin/env bash
# Stop 훅: 코드 변경이 있으면 scripts/verify.sh를 실행하고, 실패하면 종료를 차단(exit 2)한다.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}"

input=$(cat)
# 차단 후 재시도 중이면 무한 루프를 막기 위해 통과시킨다.
if [ "$(printf '%s' "$input" | jq -r '.stop_hook_active // false')" = "true" ]; then
  exit 0
fi

# 문서(.md)와 추적 파일만 바뀐 경우는 검증을 건너뛴다.
changed=$(git status --porcelain | sed -E 's/^.{3}//; s/.* -> //' | grep -Ev '\.md$|^feature_list\.json$' || true)
[ -z "$changed" ] && exit 0

output=$(scripts/verify.sh 2>&1)
status=$?
if [ $status -ne 0 ]; then
  {
    echo "scripts/verify.sh 실패 — 아래 오류를 수정한 뒤 다시 검증하세요."
    printf '%s\n' "$output" | tail -40
  } >&2
  exit 2
fi
exit 0
