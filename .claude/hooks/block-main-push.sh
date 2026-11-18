#!/usr/bin/env bash
# main 브랜치에서의 git push를 차단한다. 원격에 main이 아직 없는 최초 푸시는 허용한다.
set -uo pipefail

branch=$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")
[ "$branch" = "main" ] || exit 0

if ! git -C "${CLAUDE_PROJECT_DIR:-.}" ls-remote --exit-code --heads origin main >/dev/null 2>&1; then
  exit 0
fi

echo "main 브랜치에서 직접 push할 수 없습니다. <type>/<설명> 브랜치를 만들어 PR로 머지하세요. (docs/workflow.md 참고)" >&2
exit 2
