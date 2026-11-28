@AGENTS.md

# 머니모리(monemori) 프로젝트 규칙

개인 입력형 가계부 앱 (Expo + expo-sqlite, 서버 없음). 상세 규칙은 `docs/`에 있으며 작업 전에 관련 문서를 읽는다.

@docs/architecture.md
@docs/conventions.md
@docs/testing-and-verification.md

## 문서 목록

- `docs/architecture.md` — 디렉터리 구조, 계층, 데이터 모델, 마이그레이션 규칙
- `docs/conventions.md` — 코드·도메인·네이밍 규칙
- `docs/testing-and-verification.md` — 테스트 방침과 완료 전 검증 절차
- `docs/workflow.md` — 작업 추적(`feature_list.json`, `PROGRESS.md`)과 Git 규칙(브랜치·커밋·PR)

## Git/GitHub 허용 규칙

`git push`, `gh issue create`, `gh pr merge`는 사용자가 그 작업을 직접 허용했을 때만 수행한다. 이전 허용은 다음 작업에 적용되지 않는다. 자세한 내용은 `docs/workflow.md`의 "사용자 허용이 필요한 작업".

작업 시작 시 읽는 순서: `CLAUDE.md` → `docs/` → `feature_list.json` → `PROGRESS.md`.
